import {
  createHttp,
  createLiveApi,
  createNoPush,
  createSupabaseAuth,
  createSupabaseLiveEvents,
  type CoreServices,
  type PushTokens,
} from "@samesay/core";
import { createMockAuth, MockBackend } from "@samesay/core/mock";
import type { AppEnv } from "../config/env.ts";
import { loadDeviceId } from "../platform/device/device-id.ts";
import { createSecureStore, type KeyValueStore } from "../platform/secure-store/secure-store.ts";
import { createSupabase } from "../platform/supabase/create-supabase.ts";

export type AppServices = CoreServices & {
  mode: AppEnv["mode"];
  /** The in-memory backend; only in mock mode (demo calls, tests). */
  mock: MockBackend | null;
};

/** Everything the app talks to, built once at start-up: the live backend or the mock one. */
export function createAppServices(
  env: AppEnv,
  {
    deviceId = once(loadDeviceId),
    store = createSecureStore,
    push = createNoPush(),
  }: { deviceId?: () => string; store?: () => KeyValueStore; push?: PushTokens } = {},
): AppServices {
  if (env.mode === "mock") {
    const mock = new MockBackend();
    return {
      api: mock.api,
      auth: createMockAuth(),
      live: mock.events,
      push: createNoPush(),
      deviceId,
      mode: "mock",
      mock,
    };
  }
  const supabase = createSupabase({
    url: env.supabaseUrl,
    publishableKey: env.supabasePublishableKey,
    storage: store(),
  });
  const auth = createSupabaseAuth(supabase);
  const http = createHttp({
    baseUrl: env.apiUrl,
    getToken: auth.getToken,
    refreshToken: auth.refreshToken,
  });
  return {
    api: createLiveApi(http),
    auth,
    live: createSupabaseLiveEvents(supabase, auth.userId),
    push,
    deviceId,
    mode: "live",
    mock: null,
  };
}

/** Reads a value the first time it is needed, then keeps it. */
export function once<T>(read: () => T): () => T {
  let value: { v: T } | undefined;
  return () => {
    value ??= { v: read() };
    return value.v;
  };
}
