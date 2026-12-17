import type { ParsedPhone } from "@samesay/core";

type Reason = Exclude<ParsedPhone, { ok: true }>["reason"];

/** What to say under the field about a number that can't be used. */
const PROBLEMS: Record<Reason, string> = {
  empty: "Enter your phone number.",
  letters: "Use numbers only, like the example in the box.",
  short: "That number looks too short. Check it and try again.",
  long: "That number looks too long. Check it and try again.",
};

export const numberProblem = (reason: Reason): string => PROBLEMS[reason];

/** "+971501234567" → "+971 50 123 4567" for showing; other shapes are left as they are. */
export const spacedPhone = (e164: string): string =>
  e164.replace(/^(\+\d{3})(\d{2})(\d{3})(\d+)$/, "$1 $2 $3 $4");

/** Only digits, at most 6: what the code field keeps from typing, pasting or SMS auto-fill. */
export const cleanCode = (typed: string): string => typed.replace(/\D/g, "").slice(0, 6);
