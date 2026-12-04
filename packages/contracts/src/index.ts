/**
 * What the backend, the translator and the apps agree on. A change here is a change to all of
 * them: the backend dispatches with these shapes, the translator reads them, apps listen to them.
 */
import { z } from "zod";

/** The LiveKit agent the backend dispatches into answered calls. */
export const TRANSLATOR_AGENT = "samesay-translator";

/** Sent with the dispatch: who speaks what, in which voice, and how long translation may run. */
export const translatorDispatchSchema = z.object({
  participants: z
    .array(
      z.object({
        userId: z.string().min(1),
        lang: z.string().regex(/^[a-z]{2,3}$/),
        voiceId: z.string().min(1).nullable(),
      }),
    )
    .length(2),
  limitSeconds: z.number().int().min(60).max(86_400),
});
export type TranslatorDispatch = z.infer<typeof translatorDispatchSchema>;

/** A person's LiveKit identity in a call room: their user id, so a second device replaces the first. */
export const callIdentity = (userId: string): string => userId;

/** The user behind a LiveKit identity (older identities were "userId:device"). */
export const userIdOf = (identity: string): string => identity.split(":")[0] ?? identity;

/** The translator's audio track for one listener; apps subscribe only to their own. */
export const translationTrackName = (listenerId: string): string => `translation:${listenerId}`;

/** Data topic for captions: one JSON `Caption` per spoken sentence. */
export const CAPTIONS_TOPIC = "captions";

/** Data topic for translator status: `{ "state": "limit-reached" }`. */
export const TRANSLATION_STATUS_TOPIC = "translation-status";

export const captionSchema = z.object({
  speaker: z.string(),
  original: z.string(),
  /** null when this sentence couldn't be translated. */
  translated: z.string().nullable(),
  /** Language of the caption's main line. */
  lang: z.string(),
});
export type Caption = z.infer<typeof captionSchema>;

/** States a call moves through; the last five are final. */
export const callStateSchema = z.enum([
  "ringing",
  "accepted",
  "declined",
  "busy",
  "missed",
  "cancelled",
  "ended",
]);
export type CallState = z.infer<typeof callStateSchema>;

const isoDate = z.iso.datetime({ offset: true });

/** A call as the API returns it (`{ call }` from /api/calls). Dates are ISO strings. */
export const publicCallSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  conversationId: z.uuid(),
  callerId: z.uuid(),
  calleeId: z.uuid(),
  type: z.enum(["audio", "video"]),
  state: callStateSchema,
  createdAt: isoDate,
  ringExpiresAt: isoDate,
  answeredAt: isoDate.nullable(),
  callerJoinedAt: isoDate.nullable(),
  calleeJoinedAt: isoDate.nullable(),
  endedAt: isoDate.nullable(),
  seconds: z.number().int().nonnegative().nullable(),
});
export type PublicCall = z.infer<typeof publicCallSchema>;

// ---------- chats ----------

/** pending: being translated; done: translation attached; failed: sent untranslated; none: same language. */
export const translationStatusSchema = z.enum(["pending", "done", "failed", "none"]);

/** A message as the API returns it, and as apps show it. */
export const publicMessageSchema = z.object({
  id: z.uuid(),
  conversationId: z.uuid(),
  senderId: z.uuid(),
  /** The sending app's id for it, so a resend is recognised. */
  clientId: z.uuid(),
  body: z.string(),
  lang: z.string(),
  translation: z.string().nullable(),
  translationLang: z.string().nullable(),
  translationStatus: translationStatusSchema,
  createdAt: isoDate,
});
export type PublicMessage = z.infer<typeof publicMessageSchema>;

/** Someone you can chat with: never their phone number. */
export const publicPersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  username: z.string(),
  lang: z.string(),
  /** When this person last used the app (at most a minute stale), or null if never. */
  lastSeenAt: isoDate.nullable(),
});
export type PublicPerson = z.infer<typeof publicPersonSchema>;

/** One row of the chat list. */
export const publicConversationSchema = z.object({
  id: z.uuid(),
  other: publicPersonSchema,
  lastMessage: z
    .object({
      id: z.uuid(),
      senderId: z.uuid(),
      body: z.string(),
      translation: z.string().nullable(),
    })
    .nullable(),
  lastCall: z
    .object({ type: z.enum(["audio", "video"]), state: callStateSchema, callerId: z.uuid() })
    .nullable(),
  lastAt: isoDate,
  unread: z.number().int().nonnegative(),
  /** How far the other person's phone has received and shown this chat: the ticks on open. */
  otherDeliveredAt: isoDate.nullable(),
  otherReadAt: isoDate.nullable(),
});
export type PublicConversation = z.infer<typeof publicConversationSchema>;

/** A chat's timeline mixes messages and calls, newest first. */
export const timelineItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("message"), message: publicMessageSchema }),
  z.object({ kind: z.literal("call"), call: publicCallSchema }),
]);
export type TimelineItem = z.infer<typeof timelineItemSchema>;

/** Realtime broadcast channel for "typing…" in one chat (never stored). */
export const typingChannel = (conversationId: string): string => `typing:${conversationId}`;

/** Realtime presence channel every signed-in app joins (key = user id), for "online now". */
export const PRESENCE_CHANNEL = "online";

// ---------- your account ----------

/** Languages the app offers. */
export const appLanguageSchema = z.enum(["en", "uz", "ru"]);
export type AppLanguage = z.infer<typeof appLanguageSchema>;

/** Your own account (`{ me }` from /api/me). Only ever sent to you. */
export const meSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  username: z.string(),
  lang: z.string(),
  isGuest: z.boolean(),
  /** A ready cloned voice. */
  hasVoice: z.boolean(),
  /** null: the username can change now. */
  usernameChangeableAt: isoDate.nullable(),
  /** E.164, e.g. "+998901234567"; null for guests. */
  phone: z.string().nullable(),
  /** What's left today: call seconds (UTC day), chat characters (24-hour window). */
  translation: z.object({
    callSecondsLeft: z.number().int().nonnegative(),
    chatCharactersLeft: z.number().int().nonnegative(),
  }),
});
export type Me = z.infer<typeof meSchema>;

/** `GET /api/usernames/:username`. */
export const usernameAvailabilitySchema = z.object({ available: z.boolean() });

// ---------- safety ----------

/** `GET /api/blocks`: the people you blocked, newest first. */
export const blockedPeopleSchema = z.object({ people: z.array(publicPersonSchema) });

export const reportReasonSchema = z.enum(["spam", "abuse", "impersonation", "other"]);
export type ReportReason = z.infer<typeof reportReasonSchema>;

/** `POST /api/reports` answers 201 with this. */
export const reportFiledSchema = z.object({ reportId: z.uuid() });

/** GET /api/features: which features are on right now. Hide what's off; it answers 503. */
export const featuresSchema = z.object({
  calls: z.boolean(),
  translation: z.boolean(),
  voiceCloning: z.boolean(),
});
export type Features = z.infer<typeof featuresSchema>;
export type FeatureName = keyof Features;

/** GET /api/admin/usage: counts per UTC day, oldest first. Never names or text. */
export const adminUsageSchema = z.object({
  days: z.array(
    z.object({
      day: z.iso.date(),
      newPeople: z.number().int().nonnegative(),
      activePeople: z.number().int().nonnegative(),
      messages: z.number().int().nonnegative(),
      translatedMessages: z.number().int().nonnegative(),
      calls: z.number().int().nonnegative(),
      answeredCalls: z.number().int().nonnegative(),
      callMinutes: z.number().int().nonnegative(),
      translatedCallMinutes: z.number().int().nonnegative(),
    }),
  ),
});

/** GET /api/admin/audit: newest admin actions first. */
export const adminAuditSchema = z.object({
  entries: z.array(
    z.object({
      id: z.number().int(),
      adminId: z.uuid(),
      action: z.string(),
      target: z.string().nullable(),
      details: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
      createdAt: isoDate,
    }),
  ),
});

/** GET/POST /api/me/voice: your cloned voice, or null when you use the standard voice. */
export const voiceStatusSchema = z.enum(["processing", "ready", "failed"]);
export const myVoiceSchema = z.object({
  voice: z.object({ status: voiceStatusSchema, createdAt: isoDate }).nullable(),
});
export type MyVoice = z.infer<typeof myVoiceSchema>;
