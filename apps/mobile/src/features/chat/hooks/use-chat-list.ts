import {
  chatRowFrom,
  useConversations,
  useOnlinePeople,
  useServices,
  type LastMessage,
} from "@samesay/core";

/** One row of the chat list, ready to draw. */
export type ChatListItem = {
  id: string;
  name: string;
  preview: string;
  time: string;
  unread: number;
  online: boolean;
};

/** The line under a name: their words, or mine with "You:" in front. */
export function previewOf(last: LastMessage): string {
  switch (last.kind) {
    case "text":
      return last.own ? `You: ${last.text}` : last.text;
    case "voice":
      return `Voice message · ${last.duration}`;
    case "photo":
      return "Photo";
    case "failed":
      return "Not sent";
  }
}

/** The chat list from the API, newest first, with who is online now. */
export function useChatList() {
  const { auth } = useServices();
  const query = useConversations();
  const online = useOnlinePeople();
  const items: ChatListItem[] = (query.data ?? []).map((c) => {
    const row = chatRowFrom(c, auth.userId());
    return {
      id: row.id,
      name: row.name,
      preview: previewOf(row.last),
      time: row.time,
      unread: row.unread ?? 0,
      online: online.has(c.other.id),
    };
  });
  return { query, items };
}
