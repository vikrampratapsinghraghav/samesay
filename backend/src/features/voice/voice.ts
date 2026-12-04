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
import { TimeoutError, withTimeout } from "../../lib/timeout.js";

/** Clone attempts per person per day: each one costs money at the provider. */
const DAILY_TRIES = 3;
const DAY_SECONDS = 24 * 60 * 60;
/** A provider call never runs longer than this. */
const CLONE_TIMEOUT_MS = 60_000;
const REMOVE_TIMEOUT_MS = 8_000;
/** A voice still processing after this long was cut short (crash, deploy): it reads as failed. */
const STUCK_MS = 10 * 60_000;
/** Provider deletes per sweep run. */
const SWEEP_BATCH = 50;

const budgetKey = (userId: string) => `voice:${userId}`;

export interface MyVoice {
  status: "processing" | "ready" | "failed";
  createdAt: Date;
}

interface Upload {
  audio: Uint8Array;
  mimeType: string;
}

/** Provider errors can carry the voice id (in a URL), so only the error's name is logged. */
const errorName = (err: unknown) => (err instanceof Error ? err.name : "unknown");

/**
 * Your own voice for calls (Design 14). An upload answers `processing` at once; the provider
 * clones it in the background, and the voice becomes `ready` (calls use it) or `failed`.
 * Provider voices we drop go through a deletion queue, retried by the sweep, so none is lost.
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
  cloneTimeoutMs = CLONE_TIMEOUT_MS,
  logger,
}: {
  store: VoiceStore;
  /** Left out until the owner picks a provider. */
  cloner: VoiceCloner | undefined;
  budget: Pick<RateLimitStore, "take" | "peek">;
  now: () => Date;
  newId?: () => string;
  /** Receives the background clone job (it never rejects); tests await it. */
  background?: (job: Promise<void>) => void;
  cloneTimeoutMs?: number;
  logger: Logger;
}) {
  /** Deletes a queued voice at the provider; it leaves the queue only once that worked. */
  async function deleteQueued(voiceId: string, userId?: string): Promise<boolean> {
    if (!cloner) return false;
    try {
      await withTimeout(cloner.remove(voiceId), REMOVE_TIMEOUT_MS);
      await store.forgetDeletion(voiceId);
      return true;
    } catch (err) {
      logger.warn("voice not deleted at the provider", { userId, error: errorName(err) });
      return false;
    }
  }

  /** A provider voice the database never recorded: queue it first, then delete it. */
  async function discard(voiceId: string, userId: string): Promise<void> {
    try {
      await store.queueDeletion(voiceId);
    } catch (err) {
      logger.error("voice deletion not queued", { userId, error: errorName(err) });
    }
    await deleteQueued(voiceId, userId);
  }

  async function clone(provider: VoiceCloner, userId: string, attemptId: string, audio: Upload) {
    const controller = new AbortController();
    const pending = provider.create({ ...audio, signal: controller.signal });
    let voiceId: string | null = null;
    try {
      voiceId = (await withTimeout(pending, cloneTimeoutMs)).voiceId;
    } catch (err) {
      if (err instanceof TimeoutError) {
        controller.abort();
        // A provider that finishes anyway leaves a voice nobody uses: delete it then.
        void pending.then(
          (late) => discard(late.voiceId, userId),
          () => undefined,
        );
      }
      logger.warn("voice not cloned", { userId, attemptId, error: errorName(err) });
    }
    try {
      const replaced = await store.finish(userId, attemptId, voiceId);
      logger.info("voice clone finished", {
        userId,
        attemptId,
        status: voiceId ? "ready" : "failed",
      });
      if (replaced) await deleteQueued(replaced, userId);
    } catch (err) {
      if (err instanceof StoreRefusal && err.code === "SUPERSEDED") {
        logger.info("voice clone superseded", { userId, attemptId });
      } else {
        logger.error("voice clone not recorded", { userId, attemptId, error: errorName(err) });
      }
      // Replaced, deleted or unrecorded: this new voice must not linger at the provider.
      if (voiceId) await discard(voiceId, userId);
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

    /** The cheap checks, run before a 10 MB upload is read. `upload` still enforces them all. */
    async precheck(userId: string, { guest }: { guest: boolean }): Promise<void> {
      if (!cloner) throw new ServiceUnavailableError("Voice cloning isn't available yet");
      if (guest) throw new ForbiddenError("Sign in with your phone number to use your own voice");
      if ((await budget.peek(budgetKey(userId), DAILY_TRIES, DAY_SECONDS)) <= 0) {
        throw new RateLimitedError("You've tried 3 times today. Try again tomorrow");
      }
    },

    async upload(userId: string, audio: Upload): Promise<MyVoice> {
      if (!cloner) throw new ServiceUnavailableError("Voice cloning isn't available yet");
      const left = await budget.take(budgetKey(userId), DAILY_TRIES, DAY_SECONDS);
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

    /** Calls use the standard voice at once; the provider copy is deleted after (or swept). */
    async remove(userId: string): Promise<void> {
      const old = await store.remove(userId);
      logger.info("voice deleted", { userId });
      if (old) await deleteQueued(old, userId);
    },

    /** Retries provider deletes left over from an outage (scheduled sweep). Never rejects. */
    async sweepDeletions(): Promise<number> {
      if (!cloner) return 0;
      let done = 0;
      try {
        for (const voiceId of await store.pendingDeletions(SWEEP_BATCH)) {
          if (await deleteQueued(voiceId)) done++;
        }
      } catch (err) {
        logger.error("voice deletions not swept", { error: errorName(err) });
      }
      return done;
    },
  };
}

export type Voice = ReturnType<typeof createVoice>;
