/** A country people can sign in from: ISO code, calling code and a sample national number. */
export type Country = { code: string; name: string; dial: string; example: string };

/** Where Samesay's families live: Uzbekistan first, then the countries relatives work in. */
export const COUNTRIES: readonly Country[] = [
  { code: "UZ", name: "Uzbekistan", dial: "+998", example: "90 123 45 67" },
  { code: "AE", name: "United Arab Emirates", dial: "+971", example: "50 123 4567" },
  { code: "RU", name: "Russia", dial: "+7", example: "912 345 67 89" },
  { code: "KR", name: "South Korea", dial: "+82", example: "10 1234 5678" },
  { code: "TR", name: "Türkiye", dial: "+90", example: "501 234 56 78" },
  { code: "US", name: "United States", dial: "+1", example: "201 555 0123" },
  { code: "GB", name: "United Kingdom", dial: "+44", example: "7400 123456" },
];

export function countryByCode(code: string): Country {
  const country = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
  if (!country) throw new Error("COUNTRIES is empty");
  return country;
}

export type ParsedPhone =
  { ok: true; e164: string } | { ok: false; reason: "empty" | "letters" | "short" | "long" };

// E.164: at most 15 digits with the country code; real numbers have at least 8.
const MIN_DIGITS = 8;
const MAX_DIGITS = 15;

/**
 * "+998901234567" from what was typed. A number typed with its own "+code" keeps it;
 * otherwise the chosen country's code goes in front, without the habitual leading 0.
 */
/**
 * A search box entry as a phone number, or null when it isn't one (a name or username).
 * Without a "+code" the searcher's own country code goes in front, like in their phone book.
 */
export function phoneSearch(typed: string, myPhone: string | null): string | null {
  const text = typed.trim().replace(/^00/, "+");
  if (!/^\+?[\d\s\-().]{7,}$/.test(text)) return null;
  const mine = myPhone ? COUNTRIES.find((c) => myPhone.startsWith(c.dial)) : undefined;
  if (!text.startsWith("+") && !mine) return null;
  const parsed = parsePhone(text, mine ?? countryByCode("UZ"));
  return parsed.ok ? parsed.e164 : null;
}

export function parsePhone(typed: string, country: Country): ParsedPhone {
  const text = typed.trim();
  if (text === "") return { ok: false, reason: "empty" };
  if (!/^\+?[\d\s\-().]+$/.test(text)) return { ok: false, reason: "letters" };
  const digits = text.replace(/\D/g, "");
  const full = text.startsWith("+")
    ? digits
    : `${country.dial.slice(1)}${digits.replace(/^0+/, "")}`;
  if (full.length < MIN_DIGITS) return { ok: false, reason: "short" };
  if (full.length > MAX_DIGITS) return { ok: false, reason: "long" };
  return { ok: true, e164: `+${full}` };
}
