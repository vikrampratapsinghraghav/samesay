import { z } from "zod";
import {
  adminAuditSchema,
  adminUsageSchema,
  appLanguageSchema,
  blockedPeopleSchema,
  featuresSchema,
  meSchema,
  myVoiceSchema,
  publicCallSchema,
  publicConversationSchema,
  publicMessageSchema,
  publicPersonSchema,
  reportFiledSchema,
  reportReasonSchema,
  timelineItemSchema,
  usernameAvailabilitySchema,
} from "./index.js";

/**
 * The OpenAPI 3.1 description of the live API, built from the shared schemas so it can't drift
 * from them. `docs/api/openapi.json` is this, written by `pnpm --filter @samesay/contracts openapi`;
 * a test fails when the file is out of date. Request bodies mirror the backend's route schemas.
 */

const iso = z.iso.datetime({ offset: true });
const callBody = z.object({ call: publicCallSchema });
const messageBody = z.object({ message: publicMessageSchema });
const seenBody = z.strictObject({ upTo: iso });

const errorEnvelope = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.unknown().optional(),
  }),
});

interface Operation {
  summary: string;
  body?: z.ZodType;
  /** A multipart form instead of JSON (file uploads), as plain JSON Schema. */
  form?: Record<string, unknown>;
  /** Success status and body; a missing body means no content (204). */
  ok?: { status: number; schema?: z.ZodType };
  query?: Record<string, { schema: z.ZodType; description: string }>;
  public?: boolean;
}

const op = (summary: string, more: Omit<Operation, "summary"> = {}): Operation => ({
  summary,
  ...more,
});

const PATHS: Record<
  string,
  Partial<Record<"get" | "post" | "put" | "patch" | "delete", Operation>>
> = {
  "/api/health": {
    get: op("Liveness", {
      public: true,
      ok: { status: 200, schema: z.object({ status: z.literal("ok") }) },
    }),
  },
  "/api/ready": { get: op("Readiness (503 when the database doesn't answer)", { public: true }) },
  "/api/features": {
    get: op("Which features are on (503 when that can't be told)", {
      ok: { status: 200, schema: featuresSchema },
    }),
  },
  "/api/me": {
    get: op("Your account", { ok: { status: 200, schema: z.object({ me: meSchema }) } }),
    patch: op("Change your name or language", {
      body: z.strictObject({
        name: z.string().trim().min(1).max(40).optional(),
        lang: appLanguageSchema.optional(),
      }),
      ok: { status: 200, schema: z.object({ me: meSchema }) },
    }),
    delete: op("Delete your account", {
      body: z.strictObject({ confirm: z.literal("DELETE") }),
      ok: { status: 204 },
    }),
  },
  "/api/me/username": {
    put: op("Change your username (409 taken, 429 within 30 days)", {
      body: z.strictObject({ username: z.string() }),
      ok: { status: 200, schema: z.object({ me: meSchema }) },
    }),
  },
  "/api/me/voice": {
    get: op("Your own voice for calls (null: the standard voice)", {
      ok: { status: 200, schema: myVoiceSchema },
    }),
    post: op("Clone your voice (202; 403 guests, 429 after 3 a day, 503 switched off)", {
      form: {
        type: "object",
        required: ["audio", "consent"],
        properties: {
          audio: {
            type: "string",
            contentMediaType: "audio/mp4",
            description: "m4a, webm or wav; 1 KB to 10 MB (30 s to 3 min of speech)",
          },
          consent: { const: "true" },
        },
      },
      ok: { status: 202, schema: myVoiceSchema },
    }),
    delete: op("Delete your voice; calls use the standard voice", { ok: { status: 204 } }),
  },
  "/api/usernames/{username}": {
    get: op("Is this username free?", { ok: { status: 200, schema: usernameAvailabilitySchema } }),
  },
  "/api/people/{username}": {
    get: op("One person by exact username (404 unknown)", {
      ok: { status: 200, schema: z.object({ person: publicPersonSchema }) },
    }),
  },
  "/api/conversations": {
    get: op("Your chats, newest activity first", {
      ok: { status: 200, schema: z.object({ conversations: z.array(publicConversationSchema) }) },
    }),
    post: op("Open (or return) the chat with someone", {
      body: z.strictObject({ username: z.string() }),
      ok: {
        status: 200,
        schema: z.object({ conversationId: z.uuid(), other: publicPersonSchema }),
      },
    }),
  },
  "/api/conversations/{id}/messages": {
    get: op("The chat timeline (messages and calls)", {
      query: {
        before: { schema: iso, description: "Older than this, newest first" },
        after: { schema: iso, description: "Newer than this, oldest first (catch up)" },
        limit: { schema: z.int().min(1).max(100), description: "1 to 100 (50)" },
      },
      ok: { status: 200, schema: z.object({ items: z.array(timelineItemSchema) }) },
    }),
    post: op("Send a message (201; 200 for a resend with the same clientId)", {
      body: z.strictObject({ text: z.string().min(1).max(2000), clientId: z.uuid() }),
      ok: { status: 201, schema: messageBody },
    }),
  },
  "/api/conversations/{id}/messages/{messageId}/retry": {
    post: op("Translate a failed message again (sender only)", {
      ok: { status: 200, schema: messageBody },
    }),
  },
  "/api/conversations/{id}/delivered": {
    post: op("Delivered ticks", { body: seenBody, ok: { status: 204 } }),
  },
  "/api/conversations/{id}/read": {
    post: op("Read ticks; clears unread", { body: seenBody, ok: { status: 204 } }),
  },
  "/api/calls": {
    get: op("Your calls, newest first", {
      query: {
        before: { schema: iso, description: "Older than this" },
        limit: { schema: z.int().min(1).max(100), description: "1 to 100 (50)" },
      },
      ok: {
        status: 200,
        schema: z.object({
          items: z.array(z.object({ call: publicCallSchema, other: publicPersonSchema })),
        }),
      },
    }),
    post: op("Start a call (201 ringing; 200 when it joined a call already ringing)", {
      body: z.strictObject({ conversationId: z.uuid(), type: z.enum(["audio", "video"]) }),
      ok: { status: 201, schema: callBody },
    }),
  },
  "/api/calls/{id}": { get: op("One call", { ok: { status: 200, schema: callBody } }) },
  "/api/calls/{id}/answer": {
    post: op("Answer (409 answered elsewhere, 410 ended)", {
      body: z.strictObject({ device: z.string() }),
      ok: { status: 200, schema: callBody },
    }),
  },
  "/api/calls/{id}/decline": {
    post: op("Decline (device: this phone, so it gets no stop push)", {
      body: z.strictObject({ device: z.string().optional() }),
      ok: { status: 200, schema: callBody },
    }),
  },
  "/api/calls/{id}/cancel": {
    post: op("Cancel (caller)", { ok: { status: 200, schema: callBody } }),
  },
  "/api/calls/{id}/end": { post: op("End", { ok: { status: 200, schema: callBody } }) },
  "/api/calls/{id}/join": {
    post: op("LiveKit token for the call (10 min)", {
      ok: { status: 200, schema: z.object({ token: z.string(), url: z.string() }) },
    }),
  },
  "/api/devices": {
    post: op("Register a phone for push", {
      body: z.strictObject({
        token: z.string(),
        deviceId: z.string(),
        platform: z.enum(["ios", "android"]),
        environment: z.enum(["sandbox", "production"]),
        purpose: z.enum(["calls", "messages"]).optional(),
      }),
      ok: { status: 204 },
    }),
    delete: op("Forget a phone (sign-out)", {
      body: z.strictObject({ token: z.string() }),
      ok: { status: 204 },
    }),
  },
  "/api/blocks": {
    get: op("People you blocked", { ok: { status: 200, schema: blockedPeopleSchema } }),
    post: op("Block someone", { body: z.strictObject({ userId: z.uuid() }), ok: { status: 204 } }),
  },
  "/api/blocks/{userId}": { delete: op("Lift a block", { ok: { status: 204 } }) },
  "/api/reports": {
    post: op("Report someone (20 a day)", {
      body: z.strictObject({
        userId: z.uuid(),
        messageId: z.uuid().optional(),
        reason: reportReasonSchema,
        note: z.string().max(500).optional(),
      }),
      ok: { status: 201, schema: reportFiledSchema },
    }),
  },
  "/api/admin/features/{name}": {
    put: op("Admin: flip a kill switch", {
      body: z.strictObject({ enabled: z.boolean() }),
      ok: { status: 200, schema: featuresSchema },
    }),
  },
  "/api/admin/usage": {
    get: op("Admin: counts per UTC day", {
      query: { days: { schema: z.int().min(1).max(90), description: "1 to 90 (7)" } },
      ok: { status: 200, schema: adminUsageSchema },
    }),
  },
  "/api/admin/audit": {
    get: op("Admin: newest admin actions", {
      query: { limit: { schema: z.int().min(1).max(200), description: "1 to 200 (50)" } },
      ok: { status: 200, schema: adminAuditSchema },
    }),
  },
};

const jsonSchema = (schema: z.ZodType, io: "input" | "output") => {
  const generated: Record<string, unknown> = z.toJSONSchema(schema, {
    io,
    unrepresentable: "any",
  });
  delete generated["$schema"];
  return generated;
};

const json = (schema: z.ZodType, io: "input" | "output") => ({
  "application/json": { schema: jsonSchema(schema, io) },
});

const pathParams = (path: string) =>
  [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: { type: "string" },
  }));

function operation(path: string, o: Operation) {
  const ok = o.ok ?? { status: 200 };
  return {
    summary: o.summary,
    ...(o.public ? { security: [] } : {}),
    parameters: [
      ...pathParams(path),
      ...Object.entries(o.query ?? {}).map(([name, q]) => ({
        name,
        in: "query",
        required: false,
        description: q.description,
        schema: jsonSchema(q.schema, "input"),
      })),
    ],
    ...(o.body ? { requestBody: { required: true, content: json(o.body, "input") } } : {}),
    ...(o.form
      ? { requestBody: { required: true, content: { "multipart/form-data": { schema: o.form } } } }
      : {}),
    responses: {
      [String(ok.status)]: {
        description: "Success",
        ...(ok.schema ? { content: json(ok.schema, "output") } : {}),
      },
      default: { $ref: "#/components/responses/Error" },
    },
  };
}

export function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Samesay API",
      version: "1.0.0",
      description:
        "English ⇄ Uzbek chat and calls. Generated from @samesay/contracts; see docs/api/API.md.",
    },
    security: [{ supabase: [] }],
    paths: Object.fromEntries(
      Object.entries(PATHS).map(([path, methods]) => [
        path,
        Object.fromEntries(Object.entries(methods).map(([m, o]) => [m, operation(path, o)])),
      ]),
    ),
    components: {
      securitySchemes: {
        supabase: {
          type: "http",
          scheme: "bearer",
          description: "Supabase access token",
        },
      },
      responses: {
        Error: {
          description: "Error envelope (400, 401, 403, 404, 409, 410, 413, 429, 500, 503)",
          content: json(errorEnvelope, "output"),
        },
      },
    },
  };
}
