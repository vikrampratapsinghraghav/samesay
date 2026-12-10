import { createAppServices, once } from "./services.ts";

import { createMemoryStore } from "../platform/secure-store/secure-store.ts";

describe("createAppServices", () => {
  it("runs on the in-memory backend in mock mode", async () => {
    const services = createAppServices({ mode: "mock" }, { deviceId: () => "device-1" });
    expect(services.mode).toBe("mock");
    expect(services.mock).not.toBeNull();
    expect((await services.api.getMe()).username).toBeTruthy();
    expect(await services.push.tokens()).toEqual([]);
    services.mock?.dispose();
  });

  it("talks to the live backend and Supabase in live mode", () => {
    const services = createAppServices(
      {
        mode: "live",
        apiUrl: "https://samesay-backend.vercel.app",
        supabaseUrl: "https://example.supabase.co",
        supabasePublishableKey: "sb_publishable_test",
      },
      { deviceId: () => "device-1", store: createMemoryStore },
    );
    expect(services.mode).toBe("live");
    expect(services.mock).toBeNull();
    expect(services.deviceId()).toBe("device-1");
  });
});

describe("once", () => {
  it("reads only the first time", () => {
    const read = jest.fn(() => 1);
    const get = once(read);
    expect(get() + get()).toBe(2);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
