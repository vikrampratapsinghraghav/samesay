import type { RoomWebhooks } from "../../services/livekit-rooms.js";

/**
 * Handles a LiveKit webhook: only signed events from our project count; "room_finished"
 * ends the call in that room. Other events are acknowledged and ignored.
 */
export function createLiveKitEvents({
  webhooks,
  roomEnded,
}: {
  webhooks: RoomWebhooks;
  roomEnded: (room: string) => Promise<void>;
}) {
  return async (body: string, authorization: string | undefined): Promise<"ok" | "unsigned"> => {
    const event = await webhooks.read(body, authorization);
    if (!event) return "unsigned";
    if (event.event === "room_finished") await roomEnded(event.room);
    return "ok";
  };
}

export type LiveKitEvents = ReturnType<typeof createLiveKitEvents>;
