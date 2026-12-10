import {
  type CoreServices,
  createHttp,
  createLiveApi,
  createNoPush,
  createSupabaseAuth,
  createSupabaseLiveEvents,
} from "@samesay/core";
import { MockBackend, createMockAuth } from "@samesay/core/mock";
import type { CallMedia } from "../calls/call-media.ts";
import { createFakeMedia } from "../calls/fake-media.ts";
import { createBrowserRecorder, createFakeRecorder, type Recorder } from "../lib/recorder.ts";
import { createSupabaseClient } from "../lib/supabase.ts";
import { deviceId } from "../lib/device-id.ts";
import { readApiEnv } from "./env.ts";

/** Everything screens talk to. Built once at start-up. */
export type Services = CoreServices & {
  /** The in-memory backend; only used in mock mode (e.g. the "ring me" test call in Settings). */
  mock: MockBackend;
  mode: "mock" | "live";
  /** The microphone, for recording your voice. */
  recorder: Recorder;
  /** Call rooms: real audio and video in live mode. */
  media: CallMedia;
};

/** Mock mode needs no settings; live mode needs VITE_API_URL and the Supabase vars. */
export function createServices(env: Record<string, unknown> = import.meta.env): Services {
  const { baseUrl, mode } = readApiEnv(env);
  const mock = new MockBackend();
  if (mode === "mock" || baseUrl === undefined) {
    return {
      api: mock.api,
      deviceId,
      auth: createMockAuth(),
      live: mock.events,
      media: createFakeMedia(),
      mock,
      mode: "mock",
      push: createNoPush(),
      // Mock mode still records for real when the browser can, so the flow can be tried.
      recorder:
        typeof MediaRecorder === "undefined" ? createFakeRecorder() : createBrowserRecorder(),
    };
  }
  const supabase = createSupabaseClient(env);
  const auth = createSupabaseAuth(supabase);
  const http = createHttp({ baseUrl, getToken: auth.getToken, refreshToken: auth.refreshToken });
  const api = createLiveApi(http);
  return {
    api,
    auth,
    deviceId,
    live: createSupabaseLiveEvents(supabase, auth.userId),
    // LiveKit is large: load it when the first call starts, not with the app.
    media: {
      join: async (options) =>
        (await import("../calls/livekit-media.ts")).createLiveKitMedia().join(options),
    },
    mock,
    mode,
    push: createNoPush(),
    recorder: createBrowserRecorder(),
  };
}
