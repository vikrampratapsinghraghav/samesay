import { ChatScreen } from "./chat-screen.tsx";

export const ATTACH_STATES = ["default", "permission-denied"] as const;
export type AttachState = (typeof ATTACH_STATES)[number];

/** The chat with the attach sheet open, for the screen gallery. */
export function AttachScreen({ state = "default" }: { state?: AttachState }) {
  return (
    <ChatScreen attachOpen permissionDenied={state === "permission-denied" ? "photo" : undefined} />
  );
}
