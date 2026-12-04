import { Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { PayloadTooLargeError } from "../errors/app-error.js";
import { z } from "zod";
import type { MyVoice, Voice } from "../features/voice/voice.js";
import type { AppEnv } from "../middleware/context.js";
import { form, me } from "./request.js";

export interface VoiceRouteDeps extends Voice {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
  /** The `voiceCloning` kill switch (503 when off); guards uploads only. */
  voiceCloningOn: MiddlewareHandler<AppEnv>;
}

/** The biggest recording accepted (app.ts leaves this route's body limit to this file). */
const VOICE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
const MIN_BYTES = 1024;
const AUDIO_TYPES = ["audio/mp4", "audio/x-m4a", "audio/webm", "audio/wav", "audio/x-wav"];

const uploadSchema = z.object({
  audio: z
    .instanceof(File, { error: "attach the recording as a file" })
    .refine((f) => AUDIO_TYPES.includes(f.type), "must be m4a, webm or wav audio")
    .refine((f) => f.size >= MIN_BYTES, "the recording is too short")
    .refine((f) => f.size <= VOICE_UPLOAD_MAX_BYTES, "at most 10 MB"),
  consent: z.literal("true", 'send "true" to agree to your voice being cloned'),
});

const toPublicVoice = (v: MyVoice | null) =>
  v && { status: v.status, createdAt: v.createdAt.toISOString() };

/** /api/me/voice: your own voice for calls (Design 14). */
export function voiceRoute(deps: VoiceRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/", async (c) => c.json({ voice: toPublicVoice(await deps.get(me(c))) }))
    .post(
      "/",
      deps.voiceCloningOn,
      // Cheap checks first, so nobody makes us read 10 MB only to be refused.
      async (c, next) => {
        await deps.precheck(me(c), { guest: c.get("principal")?.kind === "guest" });
        await next();
      },
      // The file plus room for the multipart framing and the consent field.
      bodyLimit({
        maxSize: VOICE_UPLOAD_MAX_BYTES + 64 * 1024,
        onError: () => {
          throw new PayloadTooLargeError();
        },
      }),
      async (c) => {
        const { audio } = await form(c, uploadSchema);
        const voice = await deps.upload(me(c), {
          audio: new Uint8Array(await audio.arrayBuffer()),
          mimeType: audio.type,
        });
        return c.json({ voice: toPublicVoice(voice) }, 202);
      },
    )
    .delete("/", async (c) => {
      await deps.remove(me(c));
      return c.body(null, 204);
    });
}
