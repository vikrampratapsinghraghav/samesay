/**
 * Translated call time each person may use per day (UTC). Translation costs money per minute
 * (speech to text, Claude, voices), and anonymous guests are cheap to create, so theirs is smaller.
 */
export const TRANSLATION_SECONDS_PER_DAY = { user: 120 * 60, guest: 20 * 60 } as const;

/** Characters of chat messages each person may have translated per day. */
export const CHAT_CHARACTERS_PER_DAY = { user: 20_000, guest: 3_000 } as const;

/** Chat translation is counted per person in a 24-hour window (`take_rate_limit`). */
export const CHAT_BUDGET_WINDOW_SECONDS = 24 * 60 * 60;

/** The rate-limit key for a person's chat translation budget. */
export const chatBudgetKey = (userId: string): string => `chat-chars:${userId}`;
