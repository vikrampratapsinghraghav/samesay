import type { PublicPerson } from "@samesay/contracts";
import { isApiError, useMe, usePeopleSearch, usePersonByPhone } from "@samesay/core";
import { searchMode } from "../model/search-mode.ts";
import { useDebounced } from "./use-debounced.ts";

export type FindResult =
  | { state: "hint" }
  | { state: "loading" }
  | { state: "found"; people: PublicPerson[] }
  | { state: "nobody"; byPhone: boolean }
  | { state: "error"; message: string };

const FAILED = "Couldn't search right now. Check your connection and try again.";

/** Search as you type (after a pause): by name or username, or by a whole phone number. */
export function useFindPeople(typed: string): FindResult {
  const me = useMe();
  const settled = useDebounced(typed);
  const mode = searchMode(settled, me.data?.phone ?? null);
  const byName = usePeopleSearch(mode.kind === "name" ? mode.query : "");
  const byPhone = usePersonByPhone(mode.kind === "phone" ? mode.e164 : null);
  if (mode.kind === "hint") return { state: "hint" };
  if (mode.kind === "phone") {
    if (byPhone.isPending) return { state: "loading" };
    if (byPhone.isError) {
      if (isApiError(byPhone.error) && byPhone.error.status === 404) {
        return { state: "nobody", byPhone: true };
      }
      return { state: "error", message: byPhone.error.message || FAILED };
    }
    return { state: "found", people: [byPhone.data] };
  }
  if (byName.isPending) return { state: "loading" };
  if (byName.isError) return { state: "error", message: byName.error.message || FAILED };
  return byName.data.length > 0
    ? { state: "found", people: byName.data }
    : { state: "nobody", byPhone: false };
}
