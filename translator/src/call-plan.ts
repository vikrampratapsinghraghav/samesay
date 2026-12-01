import { translatorDispatchSchema } from "@samesay/contracts";

/** ElevenLabs standard voice for people who haven't recorded their own yet. */
export const STANDARD_VOICE = "EXAVITQu4vr4xnSDxMaL";

export interface Person {
  userId: string;
  lang: string;
  /** Their cloned voice, or the standard one. */
  voice: string;
}

export interface CallPlan {
  people: ReadonlyMap<string, Person>;
  /** Translation stops after this many seconds (the smaller of the two daily budgets left). */
  limitSeconds: number;
  /** The person who hears `userId` translated. */
  listenerOf(userId: string): Person | undefined;
}

/**
 * The plan for one call; "same-language" when there's nothing to translate; "invalid" when the
 * metadata is broken (a backend/translator mismatch, worth a warning).
 */
export function parseCallPlan(metadata: string): CallPlan | "same-language" | "invalid" {
  let raw: unknown;
  try {
    raw = JSON.parse(metadata);
  } catch {
    return "invalid";
  }
  const parsed = translatorDispatchSchema.safeParse(raw);
  if (!parsed.success) return "invalid";
  const [a, b] = parsed.data.participants.map((p): Person => ({
    userId: p.userId,
    lang: p.lang,
    voice: p.voiceId ?? STANDARD_VOICE,
  }));
  if (!a || !b) return "invalid";
  if (a.lang === b.lang) return "same-language";
  const people = new Map([
    [a.userId, a],
    [b.userId, b],
  ]);
  return {
    people,
    limitSeconds: parsed.data.limitSeconds,
    listenerOf: (userId) => (userId === a.userId ? b : userId === b.userId ? a : undefined),
  };
}

const NAMES = new Intl.DisplayNames(["en"], { type: "language" });

/** "uz" → "Uzbek", for the translation prompt. */
export const languageName = (code: string): string => NAMES.of(code) ?? code;
