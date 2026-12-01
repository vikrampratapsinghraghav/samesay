import { RoomServiceClient, WebhookReceiver } from "livekit-server-sdk";
import { withTimeout } from "../lib/timeout.js";

const TIMEOUT_MS = 5000;

export interface CallRooms {
  /** Closes a call's room: everyone in it (the translator too) is disconnected. */
  close(room: string): Promise<void>;
}

/** A LiveKit room event we act on. */
interface RoomEvent {
  event: string;
  room: string;
}

export interface RoomWebhooks {
  /** The event, or null when the signature doesn't check out (not from our LiveKit project). */
  read(body: string, authorization: string | undefined): Promise<RoomEvent | null>;
}

const https = (wss: string) => wss.replace(/^wss:/, "https:");

export function createCallRooms({
  url,
  apiKey,
  apiSecret,
}: {
  url: string;
  apiKey: string;
  apiSecret: string;
}): CallRooms {
  const client = new RoomServiceClient(https(url), apiKey, apiSecret);
  return {
    async close(room) {
      await withTimeout(client.deleteRoom(room), TIMEOUT_MS);
    },
  };
}

/** LiveKit signs each webhook with our API secret (a JWT carrying the body's hash). */
export function createRoomWebhooks({
  apiKey,
  apiSecret,
}: {
  apiKey: string;
  apiSecret: string;
}): RoomWebhooks {
  const receiver = new WebhookReceiver(apiKey, apiSecret);
  return {
    async read(body, authorization) {
      if (!authorization) return null;
      try {
        const event = await receiver.receive(body, authorization);
        return event.room?.name ? { event: event.event, room: event.room.name } : null;
      } catch {
        return null;
      }
    },
  };
}
