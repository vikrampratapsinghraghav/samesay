/** Language names written in their own language (SPEC 4.11): never a code like UZ. */
const NAMES: Record<string, string> = { en: "English", uz: "Oʻzbekcha", ru: "Русский" };

export const languageName = (code: string | null | undefined): string =>
  (code && NAMES[code]) ?? code ?? "";

export const LANGUAGES = Object.entries(NAMES).map(([code, name]) => ({ code, name }));
