import { TRANSLATOR_AGENT, type TranslatorDispatch as DispatchMetadata } from "@samesay/contracts";
import { AgentDispatchClient } from "livekit-server-sdk";
import { withTimeout } from "../lib/timeout.js";

const TIMEOUT_MS = 5000;

export interface TranslatorDispatch {
  /** Asks LiveKit to send the translator into a call's room, with who speaks what. */
  start(room: string, metadata: DispatchMetadata): Promise<void>;
}

export function createTranslatorDispatch({
  url,
  apiKey,
  apiSecret,
}: {
  /** The wss:// LiveKit URL; the API is the same host over https. */
  url: string;
  apiKey: string;
  apiSecret: string;
}): TranslatorDispatch {
  const client = new AgentDispatchClient(url.replace(/^wss:/, "https:"), apiKey, apiSecret);
  return {
    async start(room, metadata) {
      await withTimeout(
        client.createDispatch(room, TRANSLATOR_AGENT, { metadata: JSON.stringify(metadata) }),
        TIMEOUT_MS,
      );
    },
  };
}
