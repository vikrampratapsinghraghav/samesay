import { connect, type ClientHttp2Session } from "node:http2";
import { SignJWT, importPKCS8 } from "jose";
import type { PushResult } from "./push.js";

export interface ApnsConfig {
  /** The .p8 key's PEM text from Apple Developer. */
  keyPem: string;
  keyId: string;
  teamId: string;
  /** App bundle id + ".voip". Notifications go to the bundle id itself. */
  topic: string;
}

export interface ApnsRequest {
  host: string;
  path: string;
  headers: Record<string, string>;
  body: string;
}

/** Sends one HTTP/2 request to Apple; resolves (never rejects) with the status and Apple's reason. */
export type ApnsTransport = (req: ApnsRequest) => Promise<{ status: number; reason?: string }>;

export interface ApnsSender {
  send(push: {
    token: string;
    environment: "sandbox" | "production";
    payload: Record<string, unknown>;
    /** Apple drops the push if it can't be delivered by then. */
    expiresAt: Date;
    /** "voip" (default) rings a call through PushKit; "alert" shows a notification. */
    kind?: "voip" | "alert";
  }): Promise<PushResult>;
}

const HOSTS = {
  production: "https://api.push.apple.com",
  sandbox: "https://api.sandbox.push.apple.com",
};
// Apple accepts a token for an hour and rejects refreshing it more than every 20 minutes.
const TOKEN_REUSE_MS = 40 * 60_000;
const GONE = new Set(["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"]);

export function createApnsSender({
  config,
  transport = http2Transport(),
  now = () => new Date(),
}: {
  config: ApnsConfig;
  transport?: ApnsTransport;
  now?: () => Date;
}): ApnsSender {
  let signed: { at: number; jwt: string } | undefined;

  async function authToken(): Promise<string> {
    const t = now().getTime();
    if (signed && t - signed.at < TOKEN_REUSE_MS) return signed.jwt;
    const key = await importPKCS8(config.keyPem, "ES256");
    const jwt = await new SignJWT({})
      .setProtectedHeader({ alg: "ES256", kid: config.keyId })
      .setIssuer(config.teamId)
      .setIssuedAt(Math.floor(t / 1000))
      .sign(key);
    signed = { at: t, jwt };
    return jwt;
  }

  /** One request to one of Apple's servers, with Apple's answer as-is. */
  async function post(
    environment: "sandbox" | "production",
    { token, payload, expiresAt, kind = "voip" }: Parameters<ApnsSender["send"]>[0],
  ) {
    return transport({
      host: HOSTS[environment],
      path: `/3/device/${token}`,
      headers: {
        authorization: `bearer ${await authToken()}`,
        "apns-topic": kind === "voip" ? config.topic : config.topic.replace(/\.voip$/, ""),
        "apns-push-type": kind,
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(expiresAt.getTime() / 1000)),
      },
      body: JSON.stringify(payload),
    });
  }

  return {
    async send(push) {
      let answer = await post(push.environment, push);
      // A build can label its token with the wrong server (TestFlight and App Store builds can't
      // tell), and that server calls it a BadDeviceToken. Try the other one before dropping it.
      if (answer.reason === "BadDeviceToken") {
        answer = await post(push.environment === "sandbox" ? "production" : "sandbox", push);
      }
      const { status, reason } = answer;
      if (status === 200) return { outcome: "sent" };
      if (status === 410 || (reason !== undefined && GONE.has(reason))) return { outcome: "gone" };
      return { outcome: "failed", reason: reason ?? `HTTP ${String(status)}` };
    },
  };
}

/** One kept-alive HTTP/2 connection per Apple host, reopened when it closes. */
function http2Transport(): ApnsTransport {
  const sessions = new Map<string, ClientHttp2Session>();
  const session = (host: string) => {
    const open = sessions.get(host);
    if (open && !open.closed && !open.destroyed) return open;
    const s = connect(host);
    s.on("error", () => {
      s.destroy();
    });
    s.setTimeout(5 * 60_000, () => {
      s.close();
    });
    sessions.set(host, s);
    return s;
  };
  return (req) =>
    new Promise((resolve) => {
      let status = 0;
      let data = "";
      const stream = session(req.host).request({
        ":method": "POST",
        ":path": req.path,
        ...req.headers,
      });
      stream.setTimeout(8000, () => {
        stream.close();
        resolve({ status: 0, reason: "timeout" });
      });
      stream.on("response", (headers) => {
        status = headers[":status"] ?? 0;
      });
      stream.on("data", (chunk: Buffer) => {
        data += chunk.toString();
      });
      stream.on("end", () => {
        const reason = appleReason(data);
        resolve(reason === undefined ? { status } : { status, reason });
      });
      stream.on("error", (err: Error) => {
        resolve({ status: 0, reason: err.message });
      });
      stream.end(req.body);
    });
}

function appleReason(body: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === "object" && parsed !== null && "reason" in parsed
      ? String(parsed.reason)
      : undefined;
  } catch {
    return undefined;
  }
}
