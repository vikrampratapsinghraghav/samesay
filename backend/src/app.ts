import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { PayloadTooLargeError } from "./errors/app-error.js";
import type { DependencyProbe } from "./domain/readiness.js";
import { createReadinessCheck } from "./features/readiness/readiness.js";
import { withLogContext } from "./lib/log-context.js";
import type { Logger } from "./lib/logger.js";
import type { AppEnv } from "./middleware/context.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { requestLogger } from "./middleware/request-logger.js";
import { adminRoute, type AdminRouteDeps } from "./routes/admin.js";
import { blocksRoute, type BlocksRouteDeps } from "./routes/blocks.js";
import { callsRoute, type CallsRouteDeps } from "./routes/calls.js";
import { conversationsRoute, type ConversationsRouteDeps } from "./routes/conversations.js";
import { devicesRoute, type DevicesRouteDeps } from "./routes/devices.js";
import { featuresRoute, type FeaturesRouteDeps } from "./routes/features.js";
import type { LiveKitEvents } from "./features/calls/livekit-events.js";
import { livekitRoute } from "./routes/livekit.js";
import { meRoute, usernamesRoute, type AccountRouteDeps } from "./routes/me.js";
import { VOICE_UPLOAD_MAX_BYTES, voiceRoute, type VoiceRouteDeps } from "./routes/voice.js";
import { health } from "./routes/health.js";
import { peopleRoute, type PeopleRouteDeps } from "./routes/people.js";
import { readyRoute } from "./routes/ready.js";
import { reportsRoute, type ReportsRouteDeps } from "./routes/reports.js";

export interface AppDeps {
  logger: Logger;
  bodyLimitBytes: number;
  readinessProbes: readonly DependencyProbe[];
  readinessTimeoutMs: number;
  /** Browser origins allowed to call the API (web app, Capacitor apps). Empty: none. */
  allowedOrigins: readonly string[];
  /** Call API; left out when the database isn't configured. */
  calls?: CallsRouteDeps;
  /** Phones registering for ringing; left out when the database isn't configured. */
  devices?: DevicesRouteDeps;
  /** Finding people by username; left out when the database isn't configured. */
  people?: PeopleRouteDeps;
  /** Chats and messages; left out when the database isn't configured. */
  conversations?: ConversationsRouteDeps;
  /** Your own account and usernames; left out when the database isn't configured. */
  account?: AccountRouteDeps;
  /** Your own voice for calls; left out when the database isn't configured. */
  voice?: VoiceRouteDeps;
  /** Blocking people; left out when the database isn't configured. */
  blocks?: BlocksRouteDeps;
  /** Reporting people; left out when the database isn't configured. */
  reports?: ReportsRouteDeps;
  /** Which features are on; left out when the database isn't configured. */
  features?: FeaturesRouteDeps;
  /** Kill switches, usage and the audit log; left out when the database isn't configured. */
  admin?: AdminRouteDeps;
  /** LiveKit webhooks (room finished); left out when LiveKit isn't configured. */
  livekitEvents?: LiveKitEvents;
}

/**
 * Builds the app. No side effects: everything external comes in through `deps`.
 * Middleware order matters and is fixed here:
 *   1. requestId     every later step (logs, errors) can use the id
 *   2. requestLogger wraps the rest, so it sees the final status, including errors
 *   3. secureHeaders applied to every response, including 404 and 500
 *   4. cors          answers preflights and allows only the listed browser origins
 *   5. bodyLimit     rejects oversized bodies before any route reads them (voice uploads,
 *                    and only those, may be up to 10 MB)
 */
export function createApp({
  logger,
  bodyLimitBytes,
  readinessProbes,
  readinessTimeoutMs,
  allowedOrigins,
  calls,
  devices,
  people,
  conversations,
  account,
  voice,
  blocks,
  reports,
  features,
  admin,
  livekitEvents,
}: AppDeps) {
  const app = new Hono<AppEnv>();

  app.use(requestId());
  // Every log line written while handling this request carries its id.
  app.use((c, next) => withLogContext({ requestId: c.get("requestId") }, next));
  app.use(requestLogger(logger));
  app.use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    }),
  );
  const origins = new Set(allowedOrigins);
  app.use(
    cors({
      origin: (origin) => (origins.has(origin) ? origin : null),
      allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
      allowHeaders: ["authorization", "content-type", "x-request-id"],
      maxAge: 600,
    }),
  );
  const tooLarge = () => {
    throw new PayloadTooLargeError();
  };
  const ordinaryLimit = bodyLimit({ maxSize: bodyLimitBytes, onError: tooLarge });
  // The file plus room for the multipart framing and the consent field.
  const uploadLimit = bodyLimit({ maxSize: VOICE_UPLOAD_MAX_BYTES + 64 * 1024, onError: tooLarge });
  app.use((c, next) =>
    c.req.method === "POST" && c.req.path === "/api/me/voice"
      ? uploadLimit(c, next)
      : ordinaryLimit(c, next),
  );

  app.route("/api/health", health);
  app.route("/api/ready", readyRoute(createReadinessCheck(readinessProbes, readinessTimeoutMs)));
  if (calls) app.route("/api/calls", callsRoute(calls));
  if (devices) app.route("/api/devices", devicesRoute(devices));
  if (people) app.route("/api/people", peopleRoute(people));
  if (conversations) app.route("/api/conversations", conversationsRoute(conversations));
  if (voice) app.route("/api/me/voice", voiceRoute(voice));
  if (account) {
    app.route("/api/me", meRoute(account));
    app.route("/api/usernames", usernamesRoute(account));
  }
  if (blocks) app.route("/api/blocks", blocksRoute(blocks));
  if (reports) app.route("/api/reports", reportsRoute(reports));
  if (features) app.route("/api/features", featuresRoute(features));
  if (admin) app.route("/api/admin", adminRoute(admin));
  if (livekitEvents) app.route("/api/livekit", livekitRoute(livekitEvents));

  app.notFound(notFoundHandler);
  app.onError(errorHandler(logger));

  return app;
}
