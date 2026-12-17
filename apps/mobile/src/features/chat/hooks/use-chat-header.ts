import type { PublicConversation } from "@samesay/contracts";
import { languageName, useMe, useOnlinePeople, useTyping } from "@samesay/core";
import { chatStatus } from "../model/chat-status.ts";

/** Who you're talking to: name, the line under it, and both languages for the composer. */
export function useChatHeader(conversationId: string, chat: PublicConversation | undefined) {
  const me = useMe();
  const onlinePeople = useOnlinePeople();
  const { typing, notifyTyping } = useTyping(conversationId);
  const online = chat !== undefined && onlinePeople.has(chat.other.id);
  const theirLanguage = languageName(chat?.other.lang);
  return {
    name: chat?.other.name ?? "",
    online,
    status: chatStatus({ typing, online, lastSeenAt: chat?.other.lastSeenAt, theirLanguage }),
    myLanguage: languageName(me.data?.lang ?? "en"),
    theirLanguage,
    notifyTyping,
  };
}
