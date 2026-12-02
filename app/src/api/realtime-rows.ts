import {
  publicCallSchema,
  publicMessageSchema,
  type PublicCall,
  type PublicMessage,
} from "@samesay/contracts";
import { z } from "zod";
import type { MemberUpdate } from "./live-events.ts";

/** Realtime sends database rows: snake_case columns, timestamps without a fixed format. */
const toIso = z.string().transform((value) => new Date(value).toISOString());
const toIsoOrNull = toIso.nullable();

const messageRowSchema = z.object({
  id: z.string(),
  conversation_id: z.string(),
  sender_id: z.string(),
  client_id: z.string(),
  body: z.string(),
  lang: z.string(),
  translation: z.string().nullable(),
  translation_lang: z.string().nullable(),
  translation_status: z.string(),
  created_at: toIso,
});

const memberRowSchema = z.object({
  conversation_id: z.string(),
  user_id: z.string(),
  last_delivered_at: toIsoOrNull.optional(),
  last_read_at: toIsoOrNull.optional(),
});

const callRowSchema = z.object({
  id: z.string(),
  code: z.string(),
  conversation_id: z.string(),
  caller_id: z.string(),
  callee_id: z.string(),
  type: z.string(),
  state: z.string(),
  created_at: toIso,
  ring_expires_at: toIso,
  answered_at: toIsoOrNull,
  caller_joined_at: toIsoOrNull,
  callee_joined_at: toIsoOrNull,
  ended_at: toIsoOrNull,
  seconds: z.number().nullable(),
});

/** A messages row as a PublicMessage, or null when it doesn't match the contract. */
export function messageFromRow(row: unknown): PublicMessage | null {
  const r = messageRowSchema.safeParse(row);
  if (!r.success) return null;
  const m = r.data;
  const parsed = publicMessageSchema.safeParse({
    id: m.id,
    conversationId: m.conversation_id,
    senderId: m.sender_id,
    clientId: m.client_id,
    body: m.body,
    lang: m.lang,
    translation: m.translation,
    translationLang: m.translation_lang,
    translationStatus: m.translation_status,
    createdAt: m.created_at,
  });
  return parsed.success ? parsed.data : null;
}

export function memberFromRow(row: unknown): MemberUpdate | null {
  const r = memberRowSchema.safeParse(row);
  if (!r.success) return null;
  return {
    conversationId: r.data.conversation_id,
    userId: r.data.user_id,
    lastDeliveredAt: r.data.last_delivered_at ?? null,
    lastReadAt: r.data.last_read_at ?? null,
  };
}

export function callFromRow(row: unknown): PublicCall | null {
  const r = callRowSchema.safeParse(row);
  if (!r.success) return null;
  const c = r.data;
  const parsed = publicCallSchema.safeParse({
    id: c.id,
    code: c.code,
    conversationId: c.conversation_id,
    callerId: c.caller_id,
    calleeId: c.callee_id,
    type: c.type,
    state: c.state,
    createdAt: c.created_at,
    ringExpiresAt: c.ring_expires_at,
    answeredAt: c.answered_at,
    callerJoinedAt: c.caller_joined_at,
    calleeJoinedAt: c.callee_joined_at,
    endedAt: c.ended_at,
    seconds: c.seconds,
  });
  return parsed.success ? parsed.data : null;
}
