/** What Apple or Google said about one push: delivered, the token is dead (forget it), or failed. */
export type PushResult = "sent" | "gone" | "failed";
