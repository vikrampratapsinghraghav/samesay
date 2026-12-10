import type {
  PublicCall,
  PublicConversation,
  PublicMessage,
  PublicPerson,
} from "@samesay/contracts";
import type { Api, DeviceRegistration, Voice } from "../api/endpoints.ts";
import { ApiError } from "../api/errors.ts";
import { Hub, type LiveEvents, type MemberUpdate } from "../api/live-events.ts";
import { ME, PEOPLE, STRANGERS, mockCall, mockMessage, translate } from "./mock-data.ts";
import { seedConversations, type MockConversation } from "./mock-seed.ts";
import type { Features, Me } from "@samesay/contracts";

/** Mock numbers for finding people by phone: Zarina (no chat yet) and Dad. */
const MOCK_PHONES: Record<string, string> = { "+998901112233": "zarina", "+998905556677": "dad" };

type Events = {
  message: PublicMessage;
  member: MemberUpdate;
  call: PublicCall;
  typing: { conversationId: string; userId: string };
  online: ReadonlySet<string>;
};

const notFound = (what: string) =>
  new ApiError({ status: 404, code: "NOT_FOUND", message: `${what} not found` });

/**
 * The whole backend in memory, for building and demoing the app without a server.
 * Shapes follow docs/api/API.md; the other person answers, types and picks up calls by itself.
 */
export class MockBackend {
  private me: Me;
  private voice: Voice;
  private features: Features = { calls: true, translation: true, voiceCloning: true };
  private blocked = new Map<string, PublicPerson>();
  private readonly devices = new Map<string, DeviceRegistration>();
  private readonly conversations: MockConversation[] = seedConversations();
  private readonly calls = new Map<string, PublicCall>();
  private readonly hub = new Hub<Events>();
  private online: ReadonlySet<string> = new Set();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  /**
   * latencyMs: how long each answer takes; replyMs: how long until the other person writes back;
   * newAccount: start as someone who just signed in (placeholder name and username).
   */
  constructor(
    private readonly options: { latencyMs?: number; replyMs?: number; newAccount?: boolean } = {},
  ) {
    this.me = options.newAccount
      ? { ...ME, name: "Guest", username: "u0a1b2c3d4e5f6", hasVoice: false }
      : { ...ME };
    this.voice = options.newAccount
      ? null
      : { status: "ready", createdAt: new Date().toISOString() };
  }

  private wait<T>(value: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
      this.later(this.options.latencyMs ?? 250, () => {
        try {
          resolve(value());
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    });
  }

  private later(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  /** Stops every pending reply and timer (tests). */
  dispose() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  private conversation(id: string): MockConversation {
    const found = this.conversations.find((c) => c.id === id);
    if (!found) throw notFound("Chat");
    return found;
  }

  private findPerson(username: string): PublicPerson {
    const found = [...PEOPLE, ...STRANGERS].find((p) => p.username === username.toLowerCase());
    if (!found || this.blocked.has(found.id)) throw notFound("Person");
    return found;
  }

  private summary(c: MockConversation): PublicConversation {
    const last = c.items.at(-1);
    const lastMessage = [...c.items].reverse().find((i) => i.kind === "message");
    return {
      id: c.id,
      other: c.other,
      lastMessage:
        lastMessage?.kind === "message"
          ? {
              id: lastMessage.message.id,
              senderId: lastMessage.message.senderId,
              body: lastMessage.message.body,
              translation: lastMessage.message.translation,
            }
          : null,
      lastCall:
        last?.kind === "call"
          ? { type: last.call.type, state: last.call.state, callerId: last.call.callerId }
          : null,
      lastAt: last
        ? last.kind === "message"
          ? last.message.createdAt
          : last.call.createdAt
        : new Date().toISOString(),
      unread: c.unread,
      otherDeliveredAt: c.otherDeliveredAt,
      otherReadAt: c.otherReadAt,
    };
  }

  private setCall(call: PublicCall) {
    this.calls.set(call.id, call);
    const c = this.conversation(call.conversationId);
    const index = c.items.findIndex((i) => i.kind === "call" && i.call.id === call.id);
    if (index >= 0) c.items[index] = { kind: "call", call };
    else c.items.push({ kind: "call", call });
    this.hub.emit("call", call);
    return call;
  }

  private updateCall(id: string, patch: Partial<PublicCall>) {
    const call = this.calls.get(id);
    if (!call) throw notFound("Call");
    if (call.state !== "ringing" && call.state !== "accepted") {
      throw new ApiError({ status: 410, code: "GONE", message: "This call has ended" });
    }
    return this.setCall({ ...call, ...patch });
  }

  /** The other person reads your message, types, and answers in their language. */
  private replyTo(c: MockConversation) {
    const replyMs = this.options.replyMs ?? 2500;
    this.later(600, () => {
      c.otherDeliveredAt = c.otherReadAt = new Date().toISOString();
      this.hub.emit("member", {
        conversationId: c.id,
        userId: c.other.id,
        lastDeliveredAt: c.otherDeliveredAt,
        lastReadAt: c.otherReadAt,
      });
      this.hub.emit("typing", { conversationId: c.id, userId: c.other.id });
    });
    this.later(replyMs, () => {
      const body = c.other.lang === "en" ? "Thank you!" : "Rahmat!";
      const reply = mockMessage(c.id, c.other, this.me.lang, body, new Date().toISOString());
      c.items.push({ kind: "message", message: reply });
      this.hub.emit("message", reply);
    });
  }

  /** Demo: someone rings you (Settings → Demo incoming call). */
  /** Who the mock says is online now (demo and tests). */
  setOnline(userIds: string[]) {
    this.online = new Set(userIds);
    this.hub.emit("online", this.online);
  }

  simulateIncomingCall(type: "audio" | "video" = "video"): PublicCall {
    const c = this.conversations[0];
    if (!c) throw new Error("no mock chats");
    return this.setCall(
      mockCall(c.id, c.other.id, this.me.id, type, "ringing", new Date().toISOString()),
    );
  }

  readonly api: Api = {
    getMe: () => this.wait(() => this.me),
    updateMe: (patch) => this.wait(() => (this.me = { ...this.me, ...patch })),
    checkUsername: (username) =>
      this.wait(
        () =>
          ![...PEOPLE, ...STRANGERS].some((p) => p.username === username) &&
          username !== this.me.username,
      ),
    setUsername: (username) =>
      this.wait(() => {
        if ([...PEOPLE, ...STRANGERS].some((p) => p.username === username)) {
          throw new ApiError({ status: 409, code: "CONFLICT", message: "That username is taken" });
        }
        return (this.me = { ...this.me, username });
      }),
    getVoice: () => this.wait(() => this.voice),
    uploadVoice: () =>
      this.wait(() => (this.voice = { status: "processing", createdAt: new Date().toISOString() })),
    deleteVoice: () =>
      this.wait(() => {
        this.voice = null;
        this.me = { ...this.me, hasVoice: false };
      }),
    deleteAccount: () => this.wait(() => undefined),
    getPerson: (username) => this.wait(() => this.findPerson(username)),
    findPersonByPhone: (e164) =>
      this.wait(() => {
        const username = MOCK_PHONES[e164];
        if (!username) throw notFound("Person");
        return this.findPerson(username);
      }),
    searchPeople: (query) =>
      this.wait(() => {
        const q = query.trim().toLowerCase();
        const starts = (p: PublicPerson) =>
          p.username.startsWith(q) ||
          p.name
            .toLowerCase()
            .split(/\s+/)
            .some((word) => word.startsWith(q));
        return [...PEOPLE, ...STRANGERS]
          .filter((p) => !this.blocked.has(p.id) && starts(p))
          .slice(0, 10);
      }),
    openConversation: (username) =>
      this.wait(() => {
        const other = this.findPerson(username);
        if (other.id === this.me.id) {
          throw new ApiError({
            status: 400,
            code: "VALIDATION_FAILED",
            message: "You can't chat with yourself",
          });
        }
        let c = this.conversations.find((x) => x.other.id === other.id);
        if (!c) {
          c = {
            id: crypto.randomUUID(),
            other,
            items: [],
            unread: 0,
            otherDeliveredAt: null,
            otherReadAt: null,
          };
          this.conversations.push(c);
        }
        return { conversationId: c.id, other };
      }),
    listConversations: () =>
      this.wait(() =>
        this.conversations
          .filter((c) => !this.blocked.has(c.other.id))
          .map((c) => this.summary(c))
          .sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
      ),
    getTimeline: (id, page = {}) =>
      this.wait(() => {
        const at = (i: (typeof c.items)[number]) =>
          i.kind === "message" ? i.message.createdAt : i.call.createdAt;
        const c = this.conversation(id);
        const limit = page.limit ?? 50;
        if (page.after) return c.items.filter((i) => at(i) > (page.after ?? "")).slice(0, limit);
        const older = page.before ? c.items.filter((i) => at(i) < (page.before ?? "")) : c.items;
        return [...older].reverse().slice(0, limit);
      }),
    sendMessage: (id, text, clientId) =>
      this.wait(() => {
        const c = this.conversation(id);
        const repeat = c.items.find((i) => i.kind === "message" && i.message.clientId === clientId);
        if (repeat?.kind === "message") return repeat.message;
        const message = mockMessage(c.id, this.me, c.other.lang, text, new Date().toISOString(), {
          clientId,
        });
        c.items.push({ kind: "message", message });
        this.hub.emit("message", message);
        this.replyTo(c);
        return message;
      }),
    markDelivered: () => this.wait(() => undefined),
    markRead: (id) =>
      this.wait(() => {
        this.conversation(id).unread = 0;
      }),
    retryMessage: (id, messageId) =>
      this.wait(() => {
        const c = this.conversation(id);
        const item = c.items.find((i) => i.kind === "message" && i.message.id === messageId);
        if (item?.kind !== "message") throw notFound("Message");
        const message: PublicMessage = {
          ...item.message,
          translation: translate(item.message.body, item.message.lang),
          translationLang: c.other.lang,
          translationStatus: "done",
        };
        item.message = message;
        this.hub.emit("message", message);
        return message;
      }),
    listCalls: (page = {}) =>
      this.wait(() =>
        this.conversations
          .flatMap((c) =>
            c.items.flatMap((i) => (i.kind === "call" ? [{ call: i.call, other: c.other }] : [])),
          )
          .filter(({ call }) => !page.before || call.createdAt < page.before)
          .sort((a, b) => b.call.createdAt.localeCompare(a.call.createdAt))
          .slice(0, page.limit ?? 50),
      ),
    startCall: (conversationId, type) =>
      this.wait(() => {
        const c = this.conversation(conversationId);
        const call = this.setCall(
          mockCall(c.id, this.me.id, c.other.id, type, "ringing", new Date().toISOString()),
        );
        this.later(2000, () => {
          if (this.calls.get(call.id)?.state === "ringing") {
            this.setCall({ ...call, state: "accepted", answeredAt: new Date().toISOString() });
          }
        });
        return call;
      }),
    getCall: (id) =>
      this.wait(() => {
        const call = this.calls.get(id);
        if (!call) throw notFound("Call");
        return call;
      }),
    answerCall: (id) =>
      this.wait(() =>
        this.updateCall(id, { state: "accepted", answeredAt: new Date().toISOString() }),
      ),
    declineCall: (id) =>
      this.wait(() =>
        this.updateCall(id, { state: "declined", endedAt: new Date().toISOString() }),
      ),
    cancelCall: (id) =>
      this.wait(() =>
        this.updateCall(id, { state: "cancelled", endedAt: new Date().toISOString() }),
      ),
    endCall: (id) =>
      this.wait(() => {
        const call = this.calls.get(id);
        const answered = call?.answeredAt ? Date.parse(call.answeredAt) : Date.now();
        return this.updateCall(id, {
          state: "ended",
          endedAt: new Date().toISOString(),
          seconds: Math.round((Date.now() - answered) / 1000),
        });
      }),
    joinCall: () =>
      this.wait(() => ({ token: "mock-livekit-token", url: "wss://mock.livekit.invalid" })),
    listBlocks: () => this.wait(() => [...this.blocked.values()]),
    block: (userId) =>
      this.wait(() => {
        const person = [...PEOPLE, ...STRANGERS].find((p) => p.id === userId);
        if (!person) throw notFound("Person");
        this.blocked.set(userId, person);
      }),
    unblock: (userId) =>
      this.wait(() => {
        this.blocked.delete(userId);
      }),
    report: () => this.wait(() => crypto.randomUUID()),
    getFeatures: () => this.wait(() => this.features),
    registerDevice: (device) =>
      this.wait(() => {
        this.devices.set(device.token, device);
      }),
    forgetDevice: (token) =>
      this.wait(() => {
        this.devices.delete(token);
      }),
  };

  /** The push tokens registered now (for tests). */
  pushTokens(): string[] {
    return [...this.devices.keys()];
  }

  readonly events: LiveEvents = {
    onOnline: (listener) => {
      listener(this.online);
      return this.hub.on("online", listener);
    },
    onMessages: (conversationId, listener) =>
      this.hub.on("message", (m) => {
        if (m.conversationId === conversationId) listener(m);
      }),
    onMembers: (listener) => this.hub.on("member", listener),
    onCalls: (listener) => this.hub.on("call", listener),
    typing: (conversationId, listener) => ({
      send: () => undefined,
      stop: this.hub.on("typing", (t) => {
        if (t.conversationId === conversationId) listener(t.userId);
      }),
    }),
  };
}
