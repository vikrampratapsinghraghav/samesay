import { Hono, type Context, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { NotFoundError } from "../errors/app-error.js";
import { toPublicCall } from "../features/calls/call-view.js";
import { toPublicConversation, toPublicMessage } from "../features/conversations/chat-view.js";
import type { Chats } from "../features/conversations/create-chats.js";
import type { TimelineEntry } from "../features/conversations/list-messages.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me, query } from "./request.js";

export interface ConversationsRouteDeps extends Chats {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
  /** The `translation` kill switch, on retrying a translation. */
  translationOn: MiddlewareHandler<AppEnv>;
}

const MAX_MESSAGE = 2000;
const isoDate = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

const openSchema = z.strictObject({ username: z.string().regex(/^[A-Za-z0-9_]{3,30}$/) });
const sendSchema = z.strictObject({
  text: z
    .string()
    .max(MAX_MESSAGE, `at most ${String(MAX_MESSAGE)} characters`)
    .refine((t) => t.trim().length > 0, "can't be empty"),
  clientId: z.uuid(),
});
const seenSchema = z.strictObject({ upTo: isoDate });
const pageSchema = z
  .strictObject({
    before: isoDate.optional(),
    after: isoDate.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine((q) => !(q.before && q.after), "use before or after, not both");

const idParam = (c: Context<AppEnv>): string => {
  const parsed = z.uuid().safeParse(c.req.param("id"));
  if (!parsed.success) throw new NotFoundError("Chat not found");
  return parsed.data;
};

const toPublicEntry = (e: TimelineEntry) =>
  e.kind === "message"
    ? { kind: e.kind, message: toPublicMessage(e.message) }
    : { kind: e.kind, call: toPublicCall(e.call) };

/** /api/conversations: chats, their timeline, sending, and delivered/read ticks. Strangers get 404. */
export function conversationsRoute(deps: ConversationsRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .post("/", async (c) => {
      const { conversationId, other } = await deps.open({
        userId: me(c),
        ...(await body(c, openSchema)),
      });
      return c.json({ conversationId, other });
    })
    .get("/", async (c) => {
      const rows = await deps.list(me(c));
      return c.json({ conversations: rows.map(toPublicConversation) });
    })
    .get("/:id/messages", async (c) => {
      const { before, after, limit } = query(c, pageSchema);
      const entries = await deps.messages({
        userId: me(c),
        conversationId: idParam(c),
        limit,
        ...(before ? { before } : {}),
        ...(after ? { after } : {}),
      });
      return c.json({ items: entries.map(toPublicEntry) });
    })
    .post("/:id/messages", async (c) => {
      const conversationId = idParam(c);
      const input = await body(c, sendSchema);
      const { message, created } = await deps.send({ senderId: me(c), conversationId, ...input });
      return c.json({ message: toPublicMessage(message) }, created ? 201 : 200);
    })
    .post("/:id/messages/:messageId/retry", deps.translationOn, async (c) => {
      const conversationId = idParam(c);
      const messageId = z.uuid().safeParse(c.req.param("messageId"));
      if (!messageId.success) throw new NotFoundError("Message not found");
      const message = await deps.retry({
        senderId: me(c),
        conversationId,
        messageId: messageId.data,
      });
      return c.json({ message: toPublicMessage(message) });
    })
    .post("/:id/delivered", async (c) => {
      const conversationId = idParam(c);
      const { upTo } = await body(c, seenSchema);
      await deps.markSeen({ userId: me(c), conversationId, kind: "delivered", upTo });
      return c.body(null, 204);
    })
    .post("/:id/read", async (c) => {
      const conversationId = idParam(c);
      const { upTo } = await body(c, seenSchema);
      await deps.markSeen({ userId: me(c), conversationId, kind: "read", upTo });
      return c.body(null, 204);
    });
}
