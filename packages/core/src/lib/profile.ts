import type { Me } from "@samesay/contracts";

/** A username as people type it: 3–30 lowercase letters, digits or _. */
export const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

/** New accounts start as "Guest" with "u" + hex (backend domain/username.ts). */
const PLACEHOLDER_USERNAME = /^u[0-9a-f]{12,}$/;

export const isPlaceholderUsername = (username: string): boolean =>
  PLACEHOLDER_USERNAME.test(username);

/** Someone who signed in but hasn't picked their name and username yet. */
export const needsProfile = (me: Pick<Me, "name" | "username">): boolean =>
  isPlaceholderUsername(me.username) || me.name.trim() === "" || me.name === "Guest";

/** What to prefill: nothing for the placeholders. */
export const startingName = (me: Pick<Me, "name"> | undefined) =>
  me && me.name !== "Guest" ? me.name : "";
export const startingUsername = (me: Pick<Me, "username"> | undefined) =>
  me && !isPlaceholderUsername(me.username) ? me.username : "";
