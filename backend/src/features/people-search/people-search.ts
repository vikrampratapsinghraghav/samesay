import type { Person, ProfileStore } from "../../data/profile-store.js";
import { ValidationError } from "../../errors/app-error.js";

/** At most this many people per search: enough to find family, too few to page through users. */
export const PEOPLE_SEARCH_MAX = 10;

const MIN_LENGTH = 3;
const MAX_LENGTH = 40;
// A name or username always has a letter; text without one (a phone number) is never searched.
const HAS_LETTER = /\p{L}/u;

export interface PeopleSearchDeps {
  profiles: Pick<ProfileStore, "search">;
}

/**
 * New chat's search: people whose name or username starts with the text (a word of the name
 * counts). Names and usernames only, never phones. You, blocked people (either way), deleted and
 * guest accounts are left out by the store, so a block looks exactly like nobody.
 */
export function createPeopleSearch({ profiles }: PeopleSearchDeps) {
  return async (viewerId: string, text: string): Promise<Person[]> => {
    const query = text.trim();
    if (query.length < MIN_LENGTH || query.length > MAX_LENGTH) {
      throw new ValidationError(`Type ${String(MIN_LENGTH)} to ${String(MAX_LENGTH)} characters`);
    }
    if (!HAS_LETTER.test(query)) {
      throw new ValidationError("Search by name or username. To find a number, use Find by phone.");
    }
    const people = await profiles.search(viewerId, query, PEOPLE_SEARCH_MAX);
    return people.slice(0, PEOPLE_SEARCH_MAX);
  };
}
