/** POST /api/me/voice takes 30 s to 3 min of audio. */
export const MIN_SECONDS = 30;
export const MAX_SECONDS = 180;

/** Text to read aloud, in the language you speak, so the voice is recorded in it. */
const SCRIPTS: Record<string, string> = {
  en: "“Good morning! I hope you slept well. Tell me about your day…”",
  uz: "“Xayrli tong! Yaxshi uxladingiz degan umiddaman. Kuningiz haqida aytib bering…”",
  ru: "«Доброе утро! Надеюсь, вы хорошо выспались. Расскажите, как прошёл ваш день…»",
};

export const scriptFor = (lang: string): string => SCRIPTS[lang] ?? SCRIPTS["en"] ?? "";

/** 75 → "1:15". */
export const clock = (seconds: number): string =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;

/** Lowercase letters, digits and _ only, as the username box keeps what's typed. */
export const cleanUsername = (typed: string): string =>
  typed.toLowerCase().replace(/[^a-z0-9_]/g, "");
