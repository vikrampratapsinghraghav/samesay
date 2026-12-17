import {
  blockedPeopleSchema,
  myVoiceSchema,
  type MyVoice,
  featuresSchema,
  type Features,
  meSchema,
  reportFiledSchema,
  usernameAvailabilitySchema,
  type AppLanguage,
  type Me,
  type ReportReason,
  publicCallSchema,
  publicConversationSchema,
  publicMessageSchema,
  publicPersonSchema,
  timelineItemSchema,
  type PublicCall,
  type PublicConversation,
  type PublicMessage,
  type PublicPerson,
  type TimelineItem,
} from "@samesay/contracts";
import { z } from "zod";
import type { PushToken } from "../lib/push.ts";
import type { Http } from "./http.ts";

/** One Calls-tab row from GET /api/calls. */
const callHistoryItemSchema = z.object({ call: publicCallSchema, other: publicPersonSchema });
export type CallHistoryItem = z.infer<typeof callHistoryItemSchema>;

/** Your cloned voice, or null for the standard voice. */
export type Voice = MyVoice["voice"];

/** A phone to send pushes to: one of its push tokens plus this install's id. */
export type DeviceRegistration = PushToken & { deviceId: string };

/**
 * A voice recording to upload: a Blob on the web, or a file on the phone (React Native's
 * FormData takes `{ uri, name, type }` for files).
 */
export type VoiceUpload = Blob | { uri: string; name: string; type: string };

export type TimelinePage = { before?: string; after?: string; limit?: number };

/** Every endpoint in docs/api/API.md. Live and mock implementations both satisfy this. */
export type Api = {
  // Me (✅)
  getMe: () => Promise<Me>;
  updateMe: (patch: { name?: string; lang?: AppLanguage }) => Promise<Me>;
  checkUsername: (username: string) => Promise<boolean>;
  setUsername: (username: string) => Promise<Me>;
  getVoice: () => Promise<Voice>;
  uploadVoice: (audio: VoiceUpload) => Promise<Voice>;
  deleteVoice: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  // People (✅)
  getPerson: (username: string) => Promise<PublicPerson>;
  /** Someone by full phone number (E.164); the number goes in the body, never the URL. */
  findPersonByPhone: (e164: string) => Promise<PublicPerson>;
  /** Up to 10 people by name or username prefix; 3+ characters with a letter (never a phone). */
  searchPeople: (query: string) => Promise<PublicPerson[]>;
  // Chats (✅)
  openConversation: (username: string) => Promise<{ conversationId: string; other: PublicPerson }>;
  listConversations: () => Promise<PublicConversation[]>;
  getTimeline: (conversationId: string, page?: TimelinePage) => Promise<TimelineItem[]>;
  sendMessage: (conversationId: string, text: string, clientId: string) => Promise<PublicMessage>;
  markDelivered: (conversationId: string, upTo: string) => Promise<void>;
  markRead: (conversationId: string, upTo: string) => Promise<void>;
  retryMessage: (conversationId: string, messageId: string) => Promise<PublicMessage>;
  // Calls (✅)
  /** Recent calls across all chats, newest first (the Calls tab). */
  listCalls: (page?: { before?: string; limit?: number }) => Promise<CallHistoryItem[]>;
  startCall: (conversationId: string, type: "audio" | "video") => Promise<PublicCall>;
  getCall: (callId: string) => Promise<PublicCall>;
  answerCall: (callId: string, device: string) => Promise<PublicCall>;
  /** `device` is this phone, so the backend doesn't send it a stop push. */
  declineCall: (callId: string, device?: string) => Promise<PublicCall>;
  cancelCall: (callId: string) => Promise<PublicCall>;
  endCall: (callId: string) => Promise<PublicCall>;
  joinCall: (callId: string) => Promise<{ token: string; url: string }>;
  // Safety (✅)
  listBlocks: () => Promise<PublicPerson[]>;
  block: (userId: string) => Promise<void>;
  unblock: (userId: string) => Promise<void>;
  report: (input: {
    userId: string;
    messageId?: string;
    reason: ReportReason;
    note?: string;
  }) => Promise<string>;
  // Features (✅)
  getFeatures: () => Promise<Features>;
  // Devices (✅)
  registerDevice: (device: DeviceRegistration) => Promise<void>;
  /** On sign-out, so this phone stops getting pushes for the account. */
  forgetDevice: (token: string) => Promise<void>;
};

const callResponse = z.object({ call: publicCallSchema });
const meResponse = z.object({ me: meSchema });
const enc = encodeURIComponent;

function timelineQuery({ before, after, limit }: TimelinePage = {}): string {
  const params = new URLSearchParams();
  if (before) params.set("before", before);
  if (after) params.set("after", after);
  if (limit) params.set("limit", String(limit));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The real backend, one function per endpoint. */
export function createLiveApi(http: Http): Api {
  const call = async (path: string, body?: unknown) =>
    (await http("POST", path, { schema: callResponse, ...(body ? { body } : {}) })).call;
  return {
    getMe: async () => (await http("GET", "/api/me", { schema: meResponse })).me,
    updateMe: async (patch) =>
      (await http("PATCH", "/api/me", { body: patch, schema: meResponse })).me,
    checkUsername: async (username) =>
      (await http("GET", `/api/usernames/${enc(username)}`, { schema: usernameAvailabilitySchema }))
        .available,
    setUsername: async (username) =>
      (await http("PUT", "/api/me/username", { body: { username }, schema: meResponse })).me,
    getVoice: async () => (await http("GET", "/api/me/voice", { schema: myVoiceSchema })).voice,
    uploadVoice: async (audio) => {
      const form = new FormData();
      // React Native's FormData sends a `{ uri, name, type }` file; the DOM types only know Blob.
      form.append("audio", audio as Blob);
      form.append("consent", "true");
      // A recording can take a while to upload on a slow connection.
      const options = { form, schema: myVoiceSchema, timeoutMs: 60_000 };
      return (await http("POST", "/api/me/voice", options)).voice;
    },
    deleteVoice: () => http("DELETE", "/api/me/voice"),
    deleteAccount: () => http("DELETE", "/api/me", { body: { confirm: "DELETE" } }),
    getPerson: async (username) =>
      (
        await http("GET", `/api/people/${enc(username)}`, {
          schema: z.object({ person: publicPersonSchema }),
        })
      ).person,
    findPersonByPhone: async (e164) =>
      (
        await http("POST", "/api/people/lookup", {
          body: { phone: e164 },
          schema: z.object({ person: publicPersonSchema }),
        })
      ).person,
    searchPeople: async (query) =>
      (
        await http("GET", `/api/people/search?q=${enc(query)}`, {
          schema: z.object({ people: z.array(publicPersonSchema).max(10) }),
        })
      ).people,
    openConversation: (username) =>
      http("POST", "/api/conversations", {
        body: { username },
        schema: z.object({ conversationId: z.uuid(), other: publicPersonSchema }),
      }),
    listConversations: async () =>
      (
        await http("GET", "/api/conversations", {
          schema: z.object({ conversations: z.array(publicConversationSchema) }),
        })
      ).conversations,
    getTimeline: async (id, page) =>
      (
        await http("GET", `/api/conversations/${enc(id)}/messages${timelineQuery(page)}`, {
          schema: z.object({ items: z.array(timelineItemSchema) }),
        })
      ).items,
    sendMessage: async (id, text, clientId) =>
      (
        await http("POST", `/api/conversations/${enc(id)}/messages`, {
          body: { text, clientId },
          schema: z.object({ message: publicMessageSchema }),
        })
      ).message,
    markDelivered: (id, upTo) =>
      http("POST", `/api/conversations/${enc(id)}/delivered`, { body: { upTo } }),
    markRead: (id, upTo) => http("POST", `/api/conversations/${enc(id)}/read`, { body: { upTo } }),
    retryMessage: async (id, messageId) =>
      (
        await http("POST", `/api/conversations/${enc(id)}/messages/${enc(messageId)}/retry`, {
          schema: z.object({ message: publicMessageSchema }),
        })
      ).message,
    listCalls: async (page = {}) => {
      const params = new URLSearchParams();
      if (page.before) params.set("before", page.before);
      if (page.limit) params.set("limit", String(page.limit));
      const query = params.toString();
      return (
        await http("GET", `/api/calls${query ? `?${query}` : ""}`, {
          schema: z.object({ items: z.array(callHistoryItemSchema) }),
        })
      ).items;
    },
    startCall: (conversationId, type) => call("/api/calls", { conversationId, type }),
    getCall: async (id) =>
      (await http("GET", `/api/calls/${enc(id)}`, { schema: callResponse })).call,
    answerCall: (id, device) => call(`/api/calls/${enc(id)}/answer`, { device }),
    declineCall: (id, device) =>
      call(`/api/calls/${enc(id)}/decline`, device === undefined ? undefined : { device }),
    cancelCall: (id) => call(`/api/calls/${enc(id)}/cancel`),
    endCall: (id) => call(`/api/calls/${enc(id)}/end`),
    joinCall: (id) =>
      http("POST", `/api/calls/${enc(id)}/join`, {
        schema: z.object({ token: z.string(), url: z.string() }),
      }),
    listBlocks: async () =>
      (await http("GET", "/api/blocks", { schema: blockedPeopleSchema })).people,
    block: (userId) => http("POST", "/api/blocks", { body: { userId } }),
    unblock: (userId) => http("DELETE", `/api/blocks/${enc(userId)}`),
    report: async (input) =>
      (await http("POST", "/api/reports", { body: input, schema: reportFiledSchema })).reportId,
    getFeatures: () => http("GET", "/api/features", { schema: featuresSchema }),
    registerDevice: (device) => http("POST", "/api/devices", { body: device }),
    forgetDevice: (token) => http("DELETE", "/api/devices", { body: { token } }),
  };
}
