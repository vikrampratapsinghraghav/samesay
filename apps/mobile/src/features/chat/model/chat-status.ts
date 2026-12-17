import { lastSeen } from "@samesay/core";

/** The line under the name in a chat: typing beats online beats last seen. */
export function chatStatus({
  typing,
  online,
  lastSeenAt,
  theirLanguage,
  now,
}: {
  typing: boolean;
  online: boolean;
  lastSeenAt: string | null | undefined;
  theirLanguage: string;
  now?: Date;
}): string {
  if (typing) return "typing…";
  if (online) return "online";
  if (lastSeenAt) return lastSeen(lastSeenAt, now);
  return `Reads ${theirLanguage}`;
}
