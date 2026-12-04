import { randomUUID } from "node:crypto";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import type { VoiceStore } from "../../data/voice-store.js";
import type { VoiceCloner } from "../../domain/voice-cloner.js";
import {
  ForbiddenError,
  RateLimitedError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
import { withTimeout } from "../../lib/timeout.js";

/** Clone attempts per person per day: each one costs money at the provider. */
const DAILY_TRIES = 3;
/** A provider call never runs longer than this. */
const CLONE_TIMEOUT_MS = 60_000;
const REMOVE_TIMEOUT_MS = 8_000;
/** A voice still processing after this long was cut short (crash, deploy): it reads as failed. */
const STUCK_MS = 10 * 60_000;

export interface MyVoice {
  status: "processing" | "ready" | "failed";
  createdAt: Date;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Your own voice for calls (Design 14). An upload answers `processing` at once; the provider
 * clones it in the background, and the voice becomes `ready` (calls use it) or `failed`.
 * Without a provider configured, uploading is 503 and everything else still works.
 */
export function createVoice({
  store,
  cloner,
  budget,
  now,
  newId = randomUUID,
  background = (job) => {
    void job;
  },
  logger,
}: {
  store: VoiceStore;
  /** Left out until the owner picks a provider. */
  cloner: VoiceCloner | undefined;
  budget: Pick<RateLimitStore, "take">;
  now: () => Date;
  newId?: () => string;
  /** Receives the background clone job (it never rejects); tests await it. */
  background?: (job: Promise<void>) => void;
  logger: Logger;
}) {
  async function forgetAtProvider(voiceId: string, userId: string) {
    if (!cloner) {
      logger.warn("voice not deleted at the provider", { userId, reason: "no provider" });
      return;
    }
    try {
      await withTimeout(cloner.remove(voiceId), REMOVE_TIMEOUT_MS);
    } catch (err) {
      logger.warn("voice not deleted at the provider", { userId, error: errorText(err) });
    }
  }

  async function clone(provider: VoiceCloner, userId: string, attemptId: string, audio: Upload) {
    let voiceId: string | null = null;
    try {
      voiceId = (await withTimeout(provider.create(audio), CLONE_TIMEOUT_MS)).voiceId;
    } catch (err) {
      logger.warn("voice not cloned", { userId, attemptId, error: errorText(err) });
    }
    try {
      const replaced = await store.finish(userId, attemptId, voiceId);
      logger.info("voice clone finished", {
        userId,
        attemptId,
        status: voiceId ? "ready" : "failed",
      });
      if (replaced) await forgetAtProvider(replaced, userId);
    } catch (err) {
      // Replaced or deleted meanwhile: this new voice must not linger at the provider.
      if (err instanceof StoreRefusal && err.code === "SUPERSEDED") {
        logger.info("voice clone superseded", { userId, attemptId });
      } else {
        logger.error("voice clone not recorded", { userId, attemptId, error: errorText(err) });
      }
      if (voiceId) await forgetAtProvider(voiceId, userId);
    }
  }

  return {
    async get(userId: string): Promise<MyVoice | null> {
      const attempt = await store.get(userId);
      if (!attempt) return null;
      const stuck =
        attempt.status === "processing" && now().getTime() - attempt.createdAt.getTime() > STUCK_MS;
      return { status: stuck ? "failed" : attempt.status, createdAt: attempt.createdAt };
    },

    async upload(userId: string, audio: Upload): Promise<MyVoice> {
      if (!cloner) throw new ServiceUnavailableError("Voice cloning isn't available yet");
      const left = await budget.take(`voice:${userId}`, DAILY_TRIES, 24 * 60 * 60);
      if (left < 0) throw new RateLimitedError("You've tried 3 times today. Try again tomorrow");
      const attemptId = newId();
      await store.start(userId, attemptId).catch((err: unknown) => {
        if (err instanceof StoreRefusal && err.code === "GUEST") {
          throw new ForbiddenError("Sign in with your phone number to use your own voice");
        }
        if (err instanceof StoreRefusal && err.code === "NO_PROFILE") {
          throw new UnauthorizedError();
        }
        throw err;
      });
      logger.info("voice clone started", { userId, attemptId });
      background(clone(cloner, userId, attemptId, audio));
      return { status: "processing", createdAt: now() };
    },

    /** Calls use the standard voice at once; the provider copy is deleted after (logged). */
    async remove(userId: string): Promise<void> {
      const old = await store.remove(userId);
      logger.info("voice deleted", { userId });
      if (old) await forgetAtProvider(old, userId);
    },
  };
}

interface Upload {
  audio: Uint8Array;
  mimeType: string;
}

export type Voice = ReturnType<typeof createVoice>;
