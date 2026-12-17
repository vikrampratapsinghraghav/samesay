import { useOpenConversation } from "@samesay/core";
import { useRouter } from "expo-router";

/** Opens (or finds) the chat with someone, then shows it in place of New chat. */
export function useStartChat() {
  const router = useRouter();
  const open = useOpenConversation();
  return {
    start: (username: string) => {
      open.mutate(username, {
        onSuccess: ({ conversationId }) => {
          router.replace({ pathname: "/chat/[id]", params: { id: conversationId } });
        },
      });
    },
    starting: open.isPending,
    error: open.error?.message ?? null,
  };
}
