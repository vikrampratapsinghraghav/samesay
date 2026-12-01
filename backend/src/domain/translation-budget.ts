/**
 * Translated call time each person may use per day (UTC). Translation costs money per minute
 * (speech to text, Claude, voices), and anonymous guests are cheap to create, so theirs is smaller.
 */
export const TRANSLATION_SECONDS_PER_DAY = { user: 120 * 60, guest: 20 * 60 } as const;
