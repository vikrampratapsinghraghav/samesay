import { createCallKit, eventOf, type CallKitEvent } from "./callkit.ts";

type Handler = (data: never) => void;

function fakeKeep(saved: { name: string; data: unknown }[] = []) {
  const handlers = new Map<string, Handler>();
  return {
    handlers,
    fire: (event: string, data?: unknown) => {
      (handlers.get(event) as ((d: unknown) => void) | undefined)?.(data);
    },
    displayIncomingCall: jest.fn(),
    startCall: jest.fn(),
    reportConnectedOutgoingCallWithUUID: jest.fn(),
    endCall: jest.fn(),
    reportEndCallWithUUID: jest.fn(),
    setMutedCall: jest.fn(),
    addEventListener: jest.fn((event: string, handler: Handler) => {
      handlers.set(event, handler);
    }),
    getInitialEvents: jest.fn(() => Promise.resolve(saved)),
    clearInitialEvents: jest.fn(),
  };
}

function fakeVoip() {
  const handlers = new Map<string, (data: unknown) => void>();
  return {
    fire: (event: string, data: unknown) => handlers.get(event)?.(data),
    addEventListener: jest.fn((event: string, handler: (data: never) => void) => {
      handlers.set(event, handler as (data: unknown) => void);
    }),
  };
}

const env = () => Promise.resolve("production" as const);
const ID = "3f2c1a8e-0000-4000-8000-000000000001";

function setup(saved: { name: string; data: unknown }[] = []) {
  const keep = fakeKeep(saved);
  const voip = fakeVoip();
  // The fakes cover only what createCallKit uses.
  const callKit = createCallKit(keep as never, voip, env, 20);
  return { keep, voip, callKit };
}

describe("eventOf", () => {
  it("reads answers, ends, mutes and the audio session", () => {
    expect(eventOf("RNCallKeepPerformAnswerCallAction", { callUUID: ID.toUpperCase() })).toEqual({
      type: "answer",
      callId: ID,
    });
    expect(eventOf("RNCallKeepPerformEndCallAction", { callUUID: ID })).toEqual({
      type: "end",
      callId: ID,
    });
    expect(
      eventOf("RNCallKeepDidPerformSetMutedCallAction", { callUUID: ID, muted: true }),
    ).toEqual({ type: "mute", callId: ID, muted: true });
    expect(eventOf("RNCallKeepDidActivateAudioSession", undefined)).toEqual({
      type: "audio",
      active: true,
    });
    expect(eventOf("RNCallKeepDidDeactivateAudioSession", undefined)).toEqual({
      type: "audio",
      active: false,
    });
  });

  it("ignores anything else", () => {
    expect(eventOf("RNCallKeepPerformAnswerCallAction", {})).toBeNull();
    expect(eventOf("RNCallKeepPerformAnswerCallAction", "odd")).toBeNull();
    expect(eventOf("RNCallKeepDidPerformSetMutedCallAction", { callUUID: ID })).toBeNull();
    expect(eventOf("RNCallKeepDidDisplayIncomingCall", { callUUID: ID })).toBeNull();
  });
});

describe("createCallKit", () => {
  it("drives the call screen", () => {
    const { keep, callKit } = setup();
    callKit.showIncoming({ id: ID, name: "Dad", video: true });
    expect(keep.displayIncomingCall).toHaveBeenCalledWith(ID, "Dad", "Dad", "generic", true);
    callKit.startOutgoing({ id: ID, name: "Dad", video: false });
    expect(keep.startCall).toHaveBeenCalledWith(ID, "Dad", "Dad", "generic", false);
    callKit.connected(ID);
    expect(keep.reportConnectedOutgoingCallWithUUID).toHaveBeenCalledWith(ID);
    callKit.setMuted(ID, true);
    expect(keep.setMutedCall).toHaveBeenCalledWith(ID, true);
    callKit.end(ID);
    expect(keep.endCall).toHaveBeenCalledWith(ID);
    callKit.ended(ID, "unanswered");
    expect(keep.reportEndCallWithUUID).toHaveBeenCalledWith(ID, 3);
    callKit.ended(ID, "answered-elsewhere");
    expect(keep.reportEndCallWithUUID).toHaveBeenLastCalledWith(ID, 4);
  });

  it("holds events from before anyone listens, then passes them on live", async () => {
    const { keep, callKit } = setup([
      { name: "RNCallKeepPerformAnswerCallAction", data: { callUUID: ID } },
    ]);
    await Promise.resolve();
    await Promise.resolve();
    expect(keep.clearInitialEvents).toHaveBeenCalled();
    keep.fire("didActivateAudioSession");
    const seen: CallKitEvent[] = [];
    const stop = callKit.onEvent((event) => seen.push(event));
    expect(seen).toEqual([
      { type: "answer", callId: ID },
      { type: "audio", active: true },
    ]);
    keep.fire("endCall", { callUUID: ID });
    keep.fire("didPerformSetMutedCallAction", { callUUID: ID, muted: false });
    keep.fire("didDeactivateAudioSession");
    keep.fire("answerCall", {});
    expect(seen.slice(2)).toEqual([
      { type: "end", callId: ID },
      { type: "mute", callId: ID, muted: false },
      { type: "audio", active: false },
    ]);
    stop();
    keep.fire("endCall", { callUUID: ID });
    expect(seen).toHaveLength(5);
  });

  it("survives saved events it can't read", async () => {
    const keep = fakeKeep();
    keep.getInitialEvents.mockRejectedValueOnce(new Error("no"));
    createCallKit(keep as never, fakeVoip(), env, 20);
    await Promise.resolve();
    expect(keep.clearInitialEvents).not.toHaveBeenCalled();
  });

  it("gives the VoIP token once PushKit has it, for calls", async () => {
    const { voip, callKit } = setup();
    const pending = callKit.voipToken();
    voip.fire("register", "abc123");
    await expect(pending).resolves.toEqual({
      token: "abc123",
      platform: "ios",
      environment: "production",
      purpose: "calls",
    });
    await expect(callKit.voipToken()).resolves.toMatchObject({ token: "abc123" });
  });

  it("reads a token saved before JavaScript started, in the sandbox for dev builds", async () => {
    const keep = fakeKeep();
    const voip = fakeVoip();
    const callKit = createCallKit(keep as never, voip, () => Promise.resolve("development"), 20);
    voip.fire("didLoadWithEvents", [
      { name: "RNVoipPushRemoteNotificationReceivedEvent", data: {} },
      { name: "RNVoipPushRemoteNotificationsRegisteredEvent", data: "saved" },
    ]);
    await expect(callKit.voipToken()).resolves.toMatchObject({
      token: "saved",
      environment: "sandbox",
    });
  });

  // TestFlight and App Store builds carry no provisioning profile, so iOS can't say; they use
  // Apple's production server.
  it("uses production when the build can't tell", async () => {
    const voip = fakeVoip();
    const callKit = createCallKit(fakeKeep() as never, voip, () => Promise.resolve(null), 20);
    voip.fire("register", "abc123");
    await expect(callKit.voipToken()).resolves.toMatchObject({ environment: "production" });
  });

  it("gives null when no token comes, or the environment can't be read", async () => {
    const { voip, callKit } = setup();
    voip.fire("register", "");
    await expect(callKit.voipToken()).resolves.toBeNull();
    const broken = createCallKit(
      fakeKeep() as never,
      voip,
      () => Promise.reject(new Error("no")),
      20,
    );
    const pending = broken.voipToken();
    // The fake replaced the first instance's handler; this one is the latest listener.
    voip.fire("register", "abc");
    await expect(pending).resolves.toBeNull();
  });
});
