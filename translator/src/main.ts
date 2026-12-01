import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import {
  AutoSubscribe,
  ServerOptions,
  cli,
  defineAgent,
  log,
  type JobContext,
} from "@livekit/agents";
import WebSocket from "ws";
import { parseCallPlan } from "./call-plan.js";
import { TRANSLATOR_AGENT } from "@samesay/contracts";
import { loadEnv } from "./config.js";
import { interpretRoom } from "./room.js";
import { createClaudeTranslator } from "./services/claude-translate.js";
import { createLiveListener } from "./services/elevenlabs-listen.js";
import { createElevenLabsSpeech } from "./services/elevenlabs-speech.js";

// Checked when the worker starts, so a missing key fails the deploy, not the first real call.
const env = loadEnv();

/**
 * Entry for each call the backend dispatches: read who speaks what from the job metadata, join
 * the room (audio only) and interpret until the call ends. Same-language calls need nothing.
 */
export default defineAgent({
  entry: async (ctx: JobContext) => {
    const logger = log();
    const plan = parseCallPlan(ctx.job.metadata);
    if (plan === "same-language") {
      logger.info({ room: ctx.job.room?.name }, "nothing to translate in this call");
      return;
    }
    if (plan === "invalid") {
      logger.warn({ room: ctx.job.room?.name }, "dispatch metadata doesn't match the translator");
      return;
    }
    await ctx.connect(undefined, AutoSubscribe.AUDIO_ONLY);
    await interpretRoom(ctx.room, plan, {
      // One sentence should translate in about a second; never let one stall the queue.
      translate: createClaudeTranslator(
        new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 8000, maxRetries: 1 }),
      ),
      speak: createElevenLabsSpeech({ apiKey: env.ELEVENLABS_API_KEY }),
      listen: (language, onSentence) =>
        createLiveListener({
          apiKey: env.ELEVENLABS_API_KEY,
          language,
          onSentence,
          onError: (err) => {
            logger.warn({ error: err.message, language }, "live listening error");
          },
          open: (url, headers) => new WebSocket(url, { headers }),
        }),
      log: logger,
    });
  },
});

cli.runApp(
  new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: TRANSLATOR_AGENT }),
);
