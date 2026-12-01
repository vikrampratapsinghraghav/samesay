import { SignJWT, importPKCS8 } from "jose";
import { z } from "zod";
import type { PushResult } from "./push.js";

export interface FcmConfig {
  projectId: string;
  /** Service account e-mail and private key (PEM) from Firebase project settings. */
  clientEmail: string;
  privateKeyPem: string;
}

export interface FcmSender {
  /**
   * A high-priority data message; Android drops it after `ttlSeconds`. Data values are strings.
   * With `notification`, Android also shows it, replacing an earlier one with the same tag.
   */
  send(push: {
    token: string;
    data: Record<string, string>;
    ttlSeconds: number;
    notification?: { title: string; body: string; tag: string };
  }): Promise<PushResult>;
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const errorSchema = z.object({
  error: z.object({
    status: z.string().optional(),
    details: z.array(z.object({ errorCode: z.string().optional() })).optional(),
  }),
});

export function createFcmSender({
  config,
  fetch = globalThis.fetch,
  now = () => new Date(),
}: {
  config: FcmConfig;
  fetch?: typeof globalThis.fetch;
  now?: () => Date;
}): FcmSender {
  let access: { token: string; until: number } | undefined;

  async function accessToken(): Promise<string> {
    const t = now().getTime();
    if (access && t < access.until) return access.token;
    const key = await importPKCS8(config.privateKeyPem, "RS256");
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(config.clientEmail)
      .setAudience(TOKEN_URL)
      .setIssuedAt(Math.floor(t / 1000))
      .setExpirationTime(Math.floor(t / 1000) + 3600)
      .sign(key);
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }).toString(),
      signal: AbortSignal.timeout(8000),
    });
    const parsed = tokenSchema.safeParse(await res.json().catch(() => null));
    if (!res.ok || !parsed.success) throw new Error(`FCM sign-in failed (${String(res.status)})`);
    // Renew a minute early so a push never goes out with an expiring token.
    access = { token: parsed.data.access_token, until: t + (parsed.data.expires_in - 60) * 1000 };
    return access.token;
  }

  return {
    async send({ token, data, ttlSeconds, notification }) {
      const android = { priority: "HIGH", ttl: `${String(ttlSeconds)}s` };
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${await accessToken()}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            message: notification
              ? {
                  token,
                  data,
                  notification: { title: notification.title, body: notification.body },
                  android: { ...android, notification: { tag: notification.tag } },
                }
              : { token, data, android },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (res.ok) return { outcome: "sent" };
      const parsed = errorSchema.safeParse(await res.json().catch(() => null));
      const error = parsed.success ? parsed.data.error : undefined;
      const unregistered =
        error?.status === "NOT_FOUND" ||
        error?.details?.some((d) => d.errorCode === "UNREGISTERED") === true;
      if (unregistered) return { outcome: "gone" };
      return { outcome: "failed", reason: error?.status ?? `HTTP ${String(res.status)}` };
    },
  };
}
