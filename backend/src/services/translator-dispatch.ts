import { AgentDispatchClient } from "livekit-server-sdk";

/** Must match AGENT_NAME in translator/src/config.ts. */
const TRANSLATOR_AGENT = "samesay-translator";

export interface TranslatorDispatch {
  /** Asks LiveKit to send the translator into a call's room, with who speaks what. */
  start(room: string, metadata: string): Promise<void>;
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
      await client.createDispatch(room, TRANSLATOR_AGENT, { metadata });
    },
  };
}
