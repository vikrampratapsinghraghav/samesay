import { createBrowserRecorder, createFakeRecorder, type Recorder } from "../lib/recorder.ts";
import { createSupabaseClient } from "../lib/supabase.ts";
import { createMockAuth, createSupabaseAuth, type Auth } from "./auth.ts";
import { chooseEndpoints, createLiveApi, liveSwitch, type Api } from "./endpoints.ts";
import { readApiEnv } from "./env.ts";
import { createHttp } from "./http.ts";
import type { LiveEvents } from "./live-events.ts";
import { MockBackend } from "./mock-backend.ts";
import { createSupabaseLiveEvents } from "./supabase-live-events.ts";

/** Everything screens talk to. Built once at start-up. */
export type Services = {
  api: Api;
  auth: Auth;
  live: LiveEvents;
  /** The in-memory backend: present in mock mode (and for 🔜 endpoints in live mode). */
  mock: MockBackend;
  mode: "mock" | "live";
  /** The microphone, for recording your voice. */
  recorder: Recorder;
};

/** Mock mode needs no settings; live mode needs VITE_API_URL and the Supabase vars. */
export function createServices(env: Record<string, unknown> = import.meta.env): Services {
  const { baseUrl, mode, liveOverrides } = readApiEnv(env);
  const mock = new MockBackend();
  if (mode === "mock" || !baseUrl) {
    return {
      api: mock.api,
      auth: createMockAuth(),
      live: mock.events,
      mock,
      mode: "mock",
      // Mock mode still records for real when the browser can, so the flow can be tried.
      recorder:
        typeof MediaRecorder === "undefined" ? createFakeRecorder() : createBrowserRecorder(),
    };
  }
  const supabase = createSupabaseClient(env);
  const auth = createSupabaseAuth(supabase);
  const http = createHttp({ baseUrl, getToken: auth.getToken, refreshToken: auth.refreshToken });
  const api = chooseEndpoints(createLiveApi(http), mock.api, liveSwitch(mode, liveOverrides));
  return {
    api,
    auth,
    live: createSupabaseLiveEvents(supabase, auth.userId),
    mock,
    mode,
    recorder: createBrowserRecorder(),
  };
}
