import { createMessagePush, showWhileOpen, targetOf } from "./message-push.ts";

const CHAT = "00000000-0000-4000-8000-000000000099";

type Listener = (response: { notification: { request: { content: { data: unknown } } } }) => void;

function fakeEngine({
  granted = true,
  data = "a1b2",
  last = null,
  fail = false,
}: { granted?: boolean; data?: unknown; last?: unknown; fail?: boolean } = {}) {
  let tap: Listener = () => undefined;
  const removed = { count: 0 };
  const engine = {
    requestPermissionsAsync: jest.fn(() =>
      fail ? Promise.reject(new Error("no")) : Promise.resolve({ granted }),
    ),
    getDevicePushTokenAsync: jest.fn(() => Promise.resolve({ type: "ios", data })),
    getLastNotificationResponse: jest.fn(() =>
      last === null ? null : { notification: { request: { content: { data: last } } } },
    ),
    addNotificationResponseReceivedListener: jest.fn((listener: Listener) => {
      tap = listener;
      return {
        remove: () => {
          removed.count += 1;
        },
      };
    }),
  };
  const fire = (d: unknown) => {
    tap({ notification: { request: { content: { data: d } } } });
  };
  return { engine, fire, removed };
}

const asEngine = (e: object) => e as unknown as Parameters<typeof createMessagePush>[0];

describe("message push", () => {
  it("returns this phone's APNs token for messages", async () => {
    const { engine } = fakeEngine();
    const push = createMessagePush(asEngine(engine), () => Promise.resolve("production"), "ios");
    await expect(push.token()).resolves.toEqual({
      token: "a1b2",
      platform: "ios",
      environment: "production",
      purpose: "messages",
    });
  });

  it("uses the sandbox for development builds", async () => {
    const { engine } = fakeEngine();
    const push = createMessagePush(asEngine(engine), () => Promise.resolve("development"), "ios");
    await expect(push.token()).resolves.toMatchObject({ environment: "sandbox" });
  });

  it("uses production when the build can't tell (TestFlight, App Store)", async () => {
    const { engine } = fakeEngine();
    const push = createMessagePush(asEngine(engine), () => Promise.resolve(null), "ios");
    await expect(push.token()).resolves.toMatchObject({ environment: "production" });
  });

  it("has no token when refused, failing or not on iPhone", async () => {
    const env = () => Promise.resolve(null);
    const refused = createMessagePush(asEngine(fakeEngine({ granted: false }).engine), env, "ios");
    const failing = createMessagePush(asEngine(fakeEngine({ fail: true }).engine), env, "ios");
    const odd = createMessagePush(asEngine(fakeEngine({ data: { x: 1 } }).engine), env, "ios");
    const android = createMessagePush(asEngine(fakeEngine().engine), env, "android");
    for (const push of [refused, failing, odd, android]) {
      await expect(push.token()).resolves.toBeNull();
    }
  });

  it("opens the chat of the launching notification and of later taps", () => {
    const { engine, fire, removed } = fakeEngine({
      last: { event: "message", conversationId: CHAT, messageId: CHAT },
    });
    const push = createMessagePush(asEngine(engine), () => Promise.resolve(null), "ios");
    const opened: string[] = [];
    const stop = push.onOpen((t) => opened.push(t.conversationId));
    fire({ event: "missed-call", callId: CHAT, conversationId: CHAT });
    fire({ event: "something-else" });
    expect(opened).toEqual([CHAT, CHAT]);
    stop();
    expect(removed.count).toBe(1);
  });

  it("ignores data it doesn't know", () => {
    expect(targetOf(null)).toBeNull();
    expect(targetOf({ event: "message", conversationId: "nope" })).toBeNull();
  });

  it("shows banners while the app is open", async () => {
    type Handler = { handleNotification: () => Promise<{ shouldShowBanner: boolean }> };
    let handler: Handler | null = null;
    showWhileOpen({
      setNotificationHandler: (given) => {
        handler = given as unknown as Handler;
      },
    });
    const shown = await (handler as Handler | null)?.handleNotification();
    expect(shown?.shouldShowBanner).toBe(true);
  });
});
