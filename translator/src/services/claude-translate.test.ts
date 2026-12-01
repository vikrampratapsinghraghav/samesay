import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createClaudeTranslator } from "./claude-translate.js";

function claude(reply: unknown) {
  const sent: Record<string, unknown>[] = [];
  const client = new Anthropic({
    apiKey: "your-api-key",
    fetch: (_url: string | URL | Request, init?: RequestInit) => {
      sent.push(
        JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<string, unknown>,
      );
      return Promise.resolve(
        new Response(JSON.stringify(reply), { headers: { "content-type": "application/json" } }),
      );
    },
  });
  return { translate: createClaudeTranslator(client), sent };
}

const message = (content: unknown[], stopReason = "end_turn") => ({
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "claude-sonnet-5-5",
  content,
  stop_reason: stopReason,
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 5 },
});

const INPUT = { text: "Hello", from: "English", to: "Uzbek", history: ["Hi there"] };

describe("Claude translator", () => {
  it("asks Claude to interpret, with recent lines as context, and returns only the translation", async () => {
    const { translate, sent } = claude(message([{ type: "text", text: " Salom " }]));
    await expect(translate(INPUT)).resolves.toBe("Salom");
    const body = sent[0] ?? {};
    expect(body["model"]).toBe("claude-sonnet-5-5");
    expect(String(body["system"])).toContain(
      "Translate the speaker's English into natural, conversational Uzbek",
    );
    expect(JSON.stringify(body["messages"])).toContain("- Hi there");
  });

  it("a refusal or an empty answer is an error, never a silent blank", async () => {
    await expect(claude(message([], "refusal")).translate(INPUT)).rejects.toThrow(/declined/);
    await expect(claude(message([{ type: "text", text: "  " }])).translate(INPUT)).rejects.toThrow(
      /empty/,
    );
  });
});
