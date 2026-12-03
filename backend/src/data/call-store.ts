import { z } from "zod";
import type { Database } from "./database-types.js";
import type { SupabaseAdmin } from "./supabase-client.js";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { dbDate, parseRows } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";

const STATES = ["ringing", "accepted", "declined", "busy", "missed", "cancelled", "ended"] as const;
type StoredState = (typeof STATES)[number];

const nullableDate = dbDate.nullable();

const callRowSchema = z
  .object({
    id: z.uuid(),
    code: z.string(),
    conversation_id: z.uuid(),
    caller_id: z.uuid(),
    callee_id: z.uuid(),
    type: z.enum(["audio", "video"]),
    state: z.enum(STATES),
    created_at: dbDate,
    ring_expires_at: dbDate,
    answered_at: nullableDate,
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
  callerJoinedAt?: Date;
  calleeJoinedAt?: Date;
  endedAt?: Date;
  seconds?: number;
  /** The translator was sent into the call (counts toward the daily translation budget). */
  translated?: boolean;
}

export interface CallStore {
  /**
   * Starts a call (or returns the open one between the two, or a busy record). Refuses
   * (`StoreRefusal`) NOT_A_MEMBER, BLOCKED (either blocked the other, or a deleted account), or
   * RING_LIMIT past `ringLimit` calls an hour to the same person.
   */
  start(input: {
    callerId: string;
    conversationId: string;
    type: "audio" | "video";
    code: string;
    ringSeconds: number;
    ringLimit: number;
  }): Promise<StoredCall>;
  find(id: string): Promise<StoredCall | null>;
  /** Applies `changes` only if the call is still `from`; null when another writer got there first. */
  updateIfState(id: string, from: StoredState, changes: CallChanges): Promise<StoredCall | null>;
  /** A chat's calls for its timeline: newest first before `before`, or oldest first after `after`. */
  listByConversation(
    conversationId: string,
    cursor: { before?: Date; after?: Date; limit: number },
  ): Promise<StoredCall[]>;
  /** A person's calls in every chat, newest first, before `before` (the Calls tab). */
  listForUser(userId: string, cursor: { before?: Date; limit: number }): Promise<StoredCall[]>;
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
  if (c.callerJoinedAt) row.caller_joined_at = c.callerJoinedAt.toISOString();
  if (c.calleeJoinedAt) row.callee_joined_at = c.calleeJoinedAt.toISOString();
  if (c.endedAt) row.ended_at = c.endedAt.toISOString();
  if (c.seconds !== undefined) row.seconds = c.seconds;
  if (c.translated !== undefined) row.translated = c.translated;
  return row;
}

type Result = Parameters<typeof parseRows>[1];

const rows = (result: Result): StoredCall[] => parseRows(callRowSchema, result);
const first = (result: Result): StoredCall | null => rows(result)[0] ?? null;

export function createSupabaseCallStore(db: SupabaseAdmin): CallStore {
  return {
    async start({ callerId, conversationId, type, code, ringSeconds, ringLimit }) {
      const result = await db.rpc("start_call", {
        p_caller: callerId,
        p_conversation: conversationId,
        p_type: type,
        p_code: code,
        p_ring_seconds: ringSeconds,
        p_ring_limit: ringLimit,
      });
      const refusal = result.error?.message;
      if (refusal === "NOT_A_MEMBER" || refusal === "RING_LIMIT" || refusal === "BLOCKED") {
        throw new StoreRefusal(refusal);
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

    async listByConversation(conversationId, { before, after, limit }) {
      let query = db.from("calls").select("*").eq("conversation_id", conversationId);
      if (after) {
        query = query
          .gt("created_at", after.toISOString())
          .order("created_at", { ascending: true });
      } else {
        if (before) query = query.lt("created_at", before.toISOString());
        query = query.order("created_at", { ascending: false });
      }
      return rows(await query.limit(limit));
    },

    // userId is a signed-in user's id (a UUID from the token), never free text.
    async listForUser(userId, { before, limit }) {
      let query = db.from("calls").select("*").or(`caller_id.eq.${userId},callee_id.eq.${userId}`);
      if (before) query = query.lt("created_at", before.toISOString());
      return rows(await query.order("created_at", { ascending: false }).limit(limit));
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
