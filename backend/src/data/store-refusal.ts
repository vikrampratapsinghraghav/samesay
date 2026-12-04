/** Why the database refused a write. The feature turns it into words for people. */
export type RefusalCode =
  | "NOT_A_MEMBER"
  | "RING_LIMIT"
  | "TOKEN_TAKEN"
  | "USERNAME_TAKEN"
  | "USERNAME_INVALID"
  | "TOO_SOON"
  | "NO_PROFILE"
  | "BLOCKED"
  | "SELF_BLOCK"
  | "SELF_REPORT"
  | "NO_MESSAGE"
  | "GUEST"
  | "SUPERSEDED";

/** A store's "no" (not an outage): a rule in the database said this can't happen. */
export class StoreRefusal extends Error {
  constructor(readonly code: RefusalCode) {
    super(code);
    this.name = "StoreRefusal";
  }
}
