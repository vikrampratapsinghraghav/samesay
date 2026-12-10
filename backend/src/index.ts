import { every } from "hono/combine";
import { serve } from "@hono/node-server";
import { waitUntil } from "@vercel/functions";
import { createApp } from "./app.js";
import { createSupabaseAdminStore } from "./data/admin-store.js";
import type { StoredCall } from "./data/call-store.js";
import { createSupabaseFeatureStore } from "./data/feature-store.js";
import { createAdmin } from "./features/admin/admin.js";
import { createKillSwitches } from "./features/kill-switches/kill-switches.js";
import { hiddenUnlessSignedIn, requireAdmin, requireSwitch } from "./middleware/switch-guard.js";
import { loadEnv, type Env } from "./config/env.js";
import { createSupabaseAccountStore } from "./data/account-store.js";
import { createSupabaseBlockStore } from "./data/block-store.js";
import { createSupabaseCallStore } from "./data/call-store.js";
import { createSupabaseConversationStore } from "./data/conversation-store.js";
import { createSupabaseDeviceStore } from "./data/device-store.js";
import { createSupabaseMessageStore } from "./data/message-store.js";
import { createSupabaseProfileStore } from "./data/profile-store.js";
import { createSupabaseRateLimitStore } from "./data/rate-limit-store.js";
import { createSupabaseReportStore } from "./data/report-store.js";
import { createSupabaseAdmin, type SupabaseAdmin } from "./data/supabase-client.js";
import { createSupabaseDatabaseHealth } from "./data/supabase-database-health.js";
import { createAccount } from "./features/account/account.js";
import { createVoice } from "./features/voice/voice.js";
import { createSupabaseVoiceStore } from "./data/voice-store.js";
import { createBlocks } from "./features/blocks/blocks.js";
import { createCalls } from "./features/calls/create-calls.js";
import { createLiveKitEvents } from "./features/calls/livekit-events.js";
import { createStartTranslator } from "./features/calls/start-translator.js";
import { createChats } from "./features/conversations/create-chats.js";
import { createDevices } from "./features/devices/devices.js";
import { createMessagePush, createMissedCallPush } from "./features/message-push/message-push.js";
import { databaseProbe } from "./features/readiness/database-probe.js";
import { createPresence } from "./features/presence/presence.js";
import { createPeopleSearch } from "./features/people-search/people-search.js";
import {
  createPeopleSearchLimit,
  createPhoneLookupLimit,
  createRateLimit,
} from "./features/rate-limit/rate-limit.js";
import { createReports } from "./features/reports/reports.js";
import { createPushRinger } from "./features/ringing/push-ringer.js";
import { createSignInCheck } from "./features/sign-in-check/sign-in-check.js";
import { createLogger, type Logger } from "./lib/logger.js";
import { requireAuth } from "./middleware/auth-guard.js";
import { requireQuota } from "./middleware/quota-guard.js";
import { trackSeen } from "./middleware/seen-tracker.js";
import { createApnsSender } from "./services/apns.js";
import { createClaudeChatTranslator } from "./services/chat-translate.js";
import { createFcmSender } from "./services/fcm.js";
import { createCallRooms, createRoomWebhooks } from "./services/livekit-rooms.js";
import { createLiveKitTokens } from "./services/livekit-token.js";
import { createSupabaseTokenVerifier, supabaseSigningKeys } from "./services/supabase-token.js";
import { createTranslatorDispatch } from "./services/translator-dispatch.js";

/** How long a sign-in check may take before the request is answered 503. */
const AUTH_TIMEOUT_MS = 3000;

function loadEnvOrExit(): Env {
  try {
    return loadEnv();
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}

const env = loadEnvOrExit();
const logger = createLogger({ level: env.LOG_LEVEL });

/** Work that finishes after the reply. On Vercel the function would stop at the reply, so
 * waitUntil keeps it alive; a long-running server just lets the promise run. */
const background = (job: Promise<unknown>) => {
  if (env.VERCEL) waitUntil(job);
  else void job;
};

// Error tracking without a vendor: crashes outside a request are logged like request errors
// (one `error` line), then the process exits so the host restarts it in a clean state.
process.on("unhandledRejection", (err) => {
  logger.error("unhandled rejection", { err });
});
process.on("uncaughtException", (err) => {
  logger.error("crashed", { err });
  process.exit(1);
});

// Without LiveKit settings calls still ring and settle, but joining answers 503 and there is
// no translator, room closing or room webhook.
const livekitConfig =
  env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
    ? { url: env.LIVEKIT_URL, apiKey: env.LIVEKIT_API_KEY, apiSecret: env.LIVEKIT_API_SECRET }
    : undefined;
const livekit = livekitConfig && {
  tokens: createLiveKitTokens(livekitConfig),
  translator: createTranslatorDispatch(livekitConfig),
  rooms: createCallRooms(livekitConfig),
  webhooks: createRoomWebhooks(livekitConfig),
};

// Without Apple or FCM settings, phones of that kind ring only while the app is open.
const apns =
  env.APNS_KEY && env.APNS_KEY_ID && env.APNS_TEAM_ID && env.APNS_TOPIC
    ? createApnsSender({
        config: {
          keyPem: env.APNS_KEY,
          keyId: env.APNS_KEY_ID,
          teamId: env.APNS_TEAM_ID,
          topic: env.APNS_TOPIC,
        },
      })
    : undefined;
const fcm =
  env.FCM_PROJECT_ID && env.FCM_CLIENT_EMAIL && env.FCM_PRIVATE_KEY
    ? createFcmSender({
        config: {
          projectId: env.FCM_PROJECT_ID,
          clientEmail: env.FCM_CLIENT_EMAIL,
          privateKeyPem: env.FCM_PRIVATE_KEY,
        },
      })
    : undefined;

const chatTranslator = env.ANTHROPIC_API_KEY
  ? createClaudeChatTranslator({ apiKey: env.ANTHROPIC_API_KEY })
  : undefined;

/** Everything that needs the database: calls, chats and phone registration. */
function apiOnSupabase(url: string, db: SupabaseAdmin, log: Logger) {
  const auth = requireAuth(
    createSignInCheck(
      createSupabaseTokenVerifier({
        supabaseUrl: url,
        keys: supabaseSigningKeys(url, AUTH_TIMEOUT_MS),
      }),
    ),
    { timeoutMs: AUTH_TIMEOUT_MS },
  );
  const rateLimits = createSupabaseRateLimitStore(db);
  const devices = createSupabaseDeviceStore(db);
  const profiles = createSupabaseProfileStore(db);
  const featureStore = createSupabaseFeatureStore(db);
  const adminStore = createSupabaseAdminStore(db);
  const switches = createKillSwitches({ store: featureStore, now: () => new Date() });
  // Every signed-in route: the per-person limit, then last seen (never blocks the request).
  const limit = every(
    requireQuota(createRateLimit({ store: rateLimits }), { cost: 1, timeoutMs: AUTH_TIMEOUT_MS }),
    trackSeen(createPresence({ profiles, now: () => new Date(), logger: log })),
  );
  // No provider until the owner picks one (Design 14): uploads answer 503, the rest works.
  const voice = createVoice({
    store: createSupabaseVoiceStore(db),
    cloner: undefined,
    budget: rateLimits,
    now: () => new Date(),
    logger: log,
  });
  const callStore = createSupabaseCallStore(db);
  const blocks = createSupabaseBlockStore(db);
  const ringer = createPushRinger({
    devices,
    names: profiles,
    logger: log,
    ...(apns ? { apns } : {}),
    ...(fcm ? { fcm } : {}),
  });
  // The translator only joins answered calls while the `translation` switch is on (unknown: off).
  const switchedOn =
    (name: "translation", run: (call: StoredCall) => Promise<void>) => async (call: StoredCall) => {
      const on = await switches.isOn(name).catch(() => false);
      if (on) await run(call);
      else log.warn("translator not started", { callId: call.id, reason: `${name} switched off` });
    };
  const missedCallPush = createMissedCallPush({
    devices,
    profiles,
    logger: log,
    ...(apns ? { apns } : {}),
    ...(fcm ? { fcm } : {}),
  });
  const calls = createCalls({
    store: callStore,
    people: (ids) => profiles.people(ids),
    ringer,
    tokens: livekit?.tokens,
    logger: log,
    ...(livekit
      ? {
          onAccepted: switchedOn(
            "translation",
            createStartTranslator({
              profiles,
              markTranslated: async (callId) => {
                await callStore.updateIfState(callId, "accepted", { translated: true });
              },
              dispatch: livekit.translator,
              logger: log,
            }),
          ),
        }
      : {}),
    // Everyone (the translator too) leaves the room as soon as the call is over; then a call
    // that rang out tells the callee they missed it.
    onFinished: async (call) => {
      await livekit?.rooms.close(call.code).catch((err: unknown) => {
        log.warn("room not closed", {
          callId: call.id,
          error: err instanceof Error ? err.message : String(err),
        });
      });
      // Not awaited: the push never rejects, and must not hold up the reply or the sweep.
      background(missedCallPush(call));
    },
  });
  const chats = createChats({
    profiles,
    conversations: createSupabaseConversationStore(db),
    messages: createSupabaseMessageStore(db),
    calls: callStore,
    blocks,
    budget: rateLimits,
    translator: chatTranslator,
    translationOn: () => switches.isOn("translation"),
    onSent: createMessagePush({
      devices,
      names: profiles,
      logger: log,
      ...(apns ? { apns } : {}),
      ...(fcm ? { fcm } : {}),
    }),
    logger: log,
  });
  return {
    calls: {
      ...calls,
      auth,
      limit,
      callsOn: requireSwitch(
        () => switches.isOn("calls"),
        "Calls are switched off for now. Try again later",
      ),
      sweepSecret: env.SWEEP_SECRET,
      // The same scheduled run also unsticks translations cut short by a crash or deploy and
      // retries provider voice deletes. Each part runs even if another fails; a failed call
      // sweep still fails the run (after the others), so the scheduler sees it.
      sweep: async () => {
        const [settled, staleTranslations, voiceDeletions] = await Promise.all([
          calls.sweep().then(
            (value) => ({ ok: true as const, value }),
            (error: unknown) => ({ ok: false as const, error }),
          ),
          chats.sweepPending().catch((err: unknown) => {
            log.error("stale translations not swept", {
              error: err instanceof Error ? err.message : String(err),
            });
            return 0;
          }),
          voice.sweepDeletions(),
        ]);
        if (!settled.ok) throw settled.error;
        return { ...settled.value, staleTranslations, voiceDeletions };
      },
    },
    devices: { ...createDevices({ store: devices }), auth, limit },
    people: {
      findPerson: chats.findPerson,
      findPersonByPhone: chats.findPersonByPhone,
      searchPeople: createPeopleSearch({ profiles }),
      auth,
      limit,
      lookupLimit: requireQuota(createPhoneLookupLimit({ store: rateLimits }), {
        cost: 1,
        timeoutMs: AUTH_TIMEOUT_MS,
      }),
      searchLimit: requireQuota(createPeopleSearchLimit({ store: rateLimits }), {
        cost: 1,
        timeoutMs: AUTH_TIMEOUT_MS,
      }),
    },
    conversations: {
      ...chats,
      auth,
      limit,
      translationOn: requireSwitch(
        () => switches.isOn("translation"),
        "Translation is switched off for now. Try again later",
      ),
    },
    features: { current: switches.current, auth, limit },
    admin: {
      ...createAdmin({
        store: adminStore,
        features: featureStore,
        onSwitched: switches.forget,
        logger: log,
      }),
      // Signed out, /api/admin is a plain 404, the same as for signed-in people who aren't admins.
      auth: hiddenUnlessSignedIn(auth),
      limit,
      admin: requireAdmin((id) => adminStore.isAdmin(id), { timeoutMs: AUTH_TIMEOUT_MS }),
    },
    blocks: { ...createBlocks({ blocks, profiles, logger: log }), auth, limit },
    reports: {
      ...createReports({
        reports: createSupabaseReportStore(db),
        budget: rateLimits,
        logger: log,
      }),
      auth,
      limit,
    },
    account: {
      ...createAccount({
        accounts: createSupabaseAccountStore(db),
        calls: profiles,
        budget: rateLimits,
        logger: log,
        beforeDelete: (userId) => voice.remove(userId),
      }),
      auth,
      limit,
    },
    voice: {
      ...voice,
      auth,
      limit,
      voiceCloningOn: requireSwitch(
        () => switches.isOn("voiceCloning"),
        "Voice cloning is switched off for now. Try again later",
      ),
    },
    ...(livekit
      ? {
          livekitEvents: createLiveKitEvents({
            webhooks: livekit.webhooks,
            roomEnded: calls.roomEnded,
          }),
        }
      : {}),
  };
}

// Without Supabase settings (local dev before .env is filled in) /api/ready reports
// "not configured" and the call and device APIs aren't mounted.
const db =
  env.SUPABASE_URL && env.SUPABASE_SECRET_KEY
    ? createSupabaseAdmin({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY })
    : undefined;

const app = createApp({
  logger,
  bodyLimitBytes: env.BODY_LIMIT_BYTES,
  readinessProbes: [databaseProbe(db && createSupabaseDatabaseHealth(db))],
  readinessTimeoutMs: env.READINESS_TIMEOUT_MS,
  allowedOrigins: env.ALLOWED_ORIGINS,
  ...(db && env.SUPABASE_URL ? apiOnSupabase(env.SUPABASE_URL, db, logger) : {}),
});

const startup = {
  nodeEnv: env.NODE_ENV,
  database: Boolean(db),
  livekit: Boolean(livekit),
  applePush: Boolean(apns),
  androidPush: Boolean(fcm),
  chatTranslation: Boolean(chatTranslator),
};

// On Vercel the host calls the exported app; anywhere else (pnpm dev, a container) this
// process listens itself.
if (env.VERCEL) {
  logger.info("server started", { host: "vercel", ...startup });
} else {
  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    logger.info("server started", { port: info.port, ...startup });
  });
}

export default app;
