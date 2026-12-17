import { isApiError, useStartCall } from "@samesay/core";
import { useRouter } from "expo-router";
import { usePorts } from "../platform/index.ts";

const START_FAILED = "Couldn't start the call. Check your connection and try again.";

/**
 * Starts an audio or video call in a chat: the backend rings them, the phone's call screen
 * (CallKit) shows it as your call, and the in-app call screen opens.
 */
export function usePlaceCall() {
  const start = useStartCall();
  const { callKit } = usePorts().calls;
  const router = useRouter();
  return {
    place: (conversationId: string, name: string, type: "audio" | "video") => {
      start.mutate(
        { conversationId, type },
        {
          onSuccess: (call) => {
            callKit.startOutgoing({ id: call.id, name, video: type === "video" });
            router.push({ pathname: "/call/[id]", params: { id: call.id } });
          },
        },
      );
    },
    placing: start.isPending,
    error: start.isError ? (isApiError(start.error) ? start.error.message : START_FAILED) : null,
  };
}
