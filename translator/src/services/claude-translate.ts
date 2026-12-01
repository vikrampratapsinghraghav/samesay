import type Anthropic from "@anthropic-ai/sdk";

/**
 * Translates one spoken sentence with Claude, using the prompt and settings tuned in the first
 * app: Sonnet at low effort is about as fast as Haiku for one sentence and better at Uzbek.
 */
export function createClaudeTranslator(client: Anthropic) {
  return async ({
    text,
    from,
    to,
    history,
  }: {
    text: string;
    from: string;
    to: string;
    history: string[];
  }): Promise<string> => {
    const context = history.length
      ? `Recent conversation for context (do not translate it):\n${history.map((h) => `- ${h}`).join("\n")}\n\n`
      : "";
    const response = await client.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 1000,
      output_config: { effort: "low" },
      system:
        `You are a live interpreter between two people talking. Translate the speaker's ${from} ` +
        `into natural, conversational ${to}. Keep the tone, meaning, names and numbers. ` +
        `The input is a speech transcript, so ignore filler words and small recognition slips. ` +
        `Reply with the translation only: no notes, quotes, explanations, or alternatives in brackets. ` +
        `When a word is ambiguous, pick the most likely meaning.`,
      messages: [{ role: "user", content: `${context}Translate this:\n${text}` }],
    });
    if (response.stop_reason === "refusal")
      throw new Error("The translator declined this sentence");
    const out = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
    if (!out) throw new Error("The translation came back empty");
    return out;
  };
}
