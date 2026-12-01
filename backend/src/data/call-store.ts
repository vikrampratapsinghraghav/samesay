import { z } from "zod";
import type { Database } from "./database-types.js";
import type { SupabaseAdmin } from "./supabase-client.js";
import { ForbiddenError, RateLimitedError, ServiceUnavailableError } from "../errors/app-error.js";

const STATES = ["ringing", "accepted", "declined", "busy", "missed", "cancelled", "ended"] as const;
type StoredState = (typeof STATES)[number];

const date = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
const nullableDate = date.nullable();

const callRowSchema = z
  .object({
    id: z.uuid(),
    code: z.string(),
    conversation_id: z.uuid(),
    caller_id: z.uuid(),
    callee_id: z.uuid(),
    type: z.enum(["audio", "video"]),
    state: z.enum(STATES),
    created_at: date,
    ring_expires_at: date,
    answered_at: nullableDate,
    answered_device: z.string().nullable(),
    caller_joined_at: nullableDate,
    callee_joined_at: nullableDate,
    ended_at: nullableDate,
    seconds: z.number().int().nonnegative().nullable(),
  })
  .transform((r) => ({
    id: r.id,
    code: r.code,
    conversationId: r.conversation_id,
    callerId: r.caller_id,
    calleeId: r.callee_id,
    type: r.type,
    state: r.state,
    createdAt: r.created_at,
    ringExpiresAt: r.ring_expires_at,
    answeredAt: r.answered_at,
    answeredDevice: r.answered_device,
    callerJoinedAt: r.caller_joined_at,
    calleeJoinedAt: r.callee_joined_at,
    endedAt: r.ended_at,
    seconds: r.seconds,
  }));

/** A call as stored in the `calls` table. */
export type StoredCall = z.output<typeof callRowSchema>;

/** Columns a state change may set. */
export interface CallChanges {
  state?: StoredState;
  answeredAt?: Date;
  answeredDevice?: string;
  callerJoinedAt?: Date;
  calleeJoinedAt?: Date;
  endedAt?: Date;
  seconds?: number;
  /** The translator was sent into the call (counts toward the daily translation budget). */
  translated?: boolean;
}

export interface CallStore {
  /** Starts a call (or returns the open one between the two, or a busy record). Forbidden if not a member. */
  start(input: {
    callerId: string;
    conversationId: string;
    type: "audio" | "video";
    code: string;
    ringSeconds: number;
  }): Promise<StoredCall>;
  find(id: string): Promise<StoredCall | null>;
  /** Applies `changes` only if the call is still `from`; null when another writer got there first. */
  updateIfState(id: string, from: StoredState, changes: CallChanges): Promise<StoredCall | null>;
  /** The call in a LiveKit room (rooms are named after the call code). */
  findByCode(code: string): Promise<StoredCall | null>;
  /**
   * Calls the sweep should settle: ringing past their ring time; accepted before
   * `notJoinedBefore` without both people joined; accepted before `startedBefore` (too long).
   */
  listOverdue(
    now: Date,
    cutoffs: { notJoinedBefore: Date; startedBefore: Date },
  ): Promise<StoredCall[]>;
}

type CallUpdate = Database["public"]["Tables"]["calls"]["Update"];

/** Only the changes that were given; anything left out stays as it is in the row. */
function toColumns(c: CallChanges): CallUpdate {
  const row: CallUpdate = {};
  if (c.state) row.state = c.state;
  if (c.answeredAt) row.answered_at = c.answeredAt.toISOString();
  if (c.answeredDevice) row.answered_device = c.answeredDevice;
  if (c.callerJoinedAt) row.caller_joined_at = c.callerJoinedAt.toISOString();
  if (c.calleeJoinedAt) row.callee_joined_at = c.calleeJoinedAt.toISOString();
  if (c.endedAt) row.ended_at = c.endedAt.toISOString();
  if (c.seconds !== undefined) row.seconds = c.seconds;
  if (c.translated !== undefined) row.translated = c.translated;
  return row;
}

interface PostgrestResult {
  data: unknown;
  error: { message: string } | null;
}

function rows({ data, error }: PostgrestResult): StoredCall[] {
  if (error) throw new ServiceUnavailableError(undefined, { cause: error });
  const parsed = z.array(callRowSchema).safeParse(data);
  if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
  return parsed.data;
}

const first = (result: PostgrestResult): StoredCall | null => rows(result)[0] ?? null;

export function createSupabaseCallStore(db: SupabaseAdmin): CallStore {
  return {
    async start({ callerId, conversationId, type, code, ringSeconds }) {
      const result = await db.rpc("start_call", {
        p_caller: callerId,
        p_conversation: conversationId,
        p_type: type,
        p_code: code,
        p_ring_seconds: ringSeconds,
      });
      if (result.error?.message === "NOT_A_MEMBER") {
        throw new ForbiddenError("You can only call people you chat with");
      }
      if (result.error?.message === "RING_LIMIT") {
        throw new RateLimitedError("You've called them a lot this hour. Try again later");
      }
      const call = first({ data: result.error ? null : [result.data], error: result.error });
      if (!call) throw new ServiceUnavailableError();
      return call;
    },

    async find(id) {
      return first(await db.from("calls").select("*").eq("id", id).limit(1));
    },

    async updateIfState(id, from, changes) {
      return first(
        await db
          .from("calls")
          .update(toColumns(changes))
          .eq("id", id)
          .eq("state", from)
          .select("*"),
      );
    },

    async findByCode(code) {
      return first(await db.from("calls").select("*").eq("code", code).limit(1));
    },

    // Built only from server-made ISO dates, never from request input.
    async listOverdue(now, { notJoinedBefore, startedBefore }) {
      return rows(
        await db
          .from("calls")
          .select("*")
          .or(
            `and(state.eq.ringing,ring_expires_at.lte.${now.toISOString()}),` +
              `and(state.eq.accepted,answered_at.lte.${notJoinedBefore.toISOString()},or(caller_joined_at.is.null,callee_joined_at.is.null)),` +
              `and(state.eq.accepted,answered_at.lte.${startedBefore.toISOString()})`,
          ),
      );
    },
  };
}
