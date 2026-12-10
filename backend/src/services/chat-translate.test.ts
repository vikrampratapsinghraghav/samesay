import { describe, expect, it } from "vitest";
import { createClaudeChatTranslator } from "./chat-translate.js";

function claude(reply: unknown) {
  const sent: Record<string, unknown>[] = [];
  const translator = createClaudeChatTranslator({
    apiKey: "sk-ant-your-api-key",
    fetch: (_url, init) => {
      sent.push(
        JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<string, unknown>,
      );
      return Promise.resolve(
        new Response(JSON.stringify(reply), { headers: { "content-type": "application/json" } }),
      );
    },
  });
  return { translator, sent };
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

const INPUT = { text: "See you at 7", from: "en", to: "uz", history: ["Hi"] };

describe("Claude chat translator", () => {
  it("translates between the named languages, with earlier messages as context", async () => {
    const { translator, sent } = claude(
      message([{ type: "text", text: " Soat 7 da ko'rishamiz " }]),
    );
    await expect(translator.translate(INPUT)).resolves.toBe("Soat 7 da ko'rishamiz");
    const body = sent[0] ?? {};
    expect(body["model"]).toBe("claude-sonnet-5-5");
    expect(String(body["system"])).toContain(
      "Translate the English message into natural, conversational Uzbek",
    );
    expect(JSON.stringify(body["messages"])).toContain("- Hi");
  });

  it("a refusal or an empty answer is an error, never a blank translation", async () => {
    await expect(claude(message([], "refusal")).translator.translate(INPUT)).rejects.toThrow(
      /declined/,
    );
    await expect(
      claude(message([{ type: "text", text: " " }])).translator.translate(INPUT),
    ).rejects.toThrow(/empty/);
  });

  it("a key pasted with the next .env line uses just the key, and never sends the rest", async () => {
    const headers: string[] = [];
    const translator = createClaudeChatTranslator({
      apiKey: "sk-ant-api03-abcdefghijklmnop\nOTHER_KEY=sk_zyxwvutsrqponmlk",
      fetch: (url, init) => {
        const sentHeaders = new Headers(url instanceof Request ? url.headers : init?.headers);
        headers.push(sentHeaders.get("x-api-key") ?? sentHeaders.get("authorization") ?? "");
        return Promise.resolve(
          new Response(JSON.stringify(message([{ type: "text", text: "Salom" }])), {
            headers: { "content-type": "application/json" },
          }),
        );
      },
    });
    await expect(
      translator.translate({ text: "Hi", from: "en", to: "uz", history: [] }),
    ).resolves.toBe("Salom");
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain("sk-ant-api03-abcdefghijklmnop");
    expect(headers[0]).not.toContain("OTHER_KEY");
  });

  it("something that isn't a Claude key fails safely, without sending or quoting it", async () => {
    let sent = false;
    const translator = createClaudeChatTranslator({
      apiKey: "ELEVENLABS_API_KEY=sk_zyxwvutsrqponmlk",
      fetch: () => {
        sent = true;
        return Promise.reject(new Error("unreachable"));
      },
    });
    const error: Error = await translator
      .translate({ text: "Hi", from: "en", to: "uz", history: [] })
      .then(
        () => new Error("expected a failure"),
        (e: unknown) => e as Error,
      );
    expect(error.message).toContain("doesn't look like a Claude key");
    expect(error.message).not.toContain("zyxwvu");
    expect(sent).toBe(false);
  });

  it("network errors never carry the key", async () => {
    const apiKey = "sk-ant-api03-secretsecretsecret";
    const translator = createClaudeChatTranslator({
      apiKey,
      fetch: () =>
        Promise.reject(new Error(`bad header "Bearer ${apiKey}" and sk_another_key_123456`)),
    });
    const error: Error = await translator
      .translate({ text: "Hi", from: "en", to: "uz", history: [] })
      .then(
        () => new Error("expected a failure"),
        (e: unknown) => e as Error,
      );
    expect(error.message).not.toContain("secretsecret");
    expect(error.message).not.toContain("another_key");
  });
});
