/**
 * What Apple or Google said about one push: delivered; the token is dead (forget it); or it
 * failed, with their reason code for the logs (never user data).
 */
export type PushResult =
  { outcome: "sent" } | { outcome: "gone" } | { outcome: "failed"; reason: string };
