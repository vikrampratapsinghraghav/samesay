import { isSearchable, phoneSearch } from "@samesay/core";

/** What the search box holds: a whole phone number, a name to search, or not enough yet. */
export type SearchMode =
  { kind: "hint" } | { kind: "phone"; e164: string } | { kind: "name"; query: string };

export function searchMode(typed: string, myPhone: string | null): SearchMode {
  const e164 = phoneSearch(typed, myPhone);
  if (e164) return { kind: "phone", e164 };
  const query = typed.trim();
  return isSearchable(query) ? { kind: "name", query } : { kind: "hint" };
}

/** The text sent with Invite: what Samesay does and how to find you. */
export function inviteMessage(username: string | undefined): string {
  const findMe = username ? ` Find me there: @${username}.` : "";
  return `Let's talk on Samesay: you write in your language, I read it in mine.${findMe}`;
}
