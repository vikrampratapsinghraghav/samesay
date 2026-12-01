import { languageName, type Person } from "./call-plan.js";

/** What both screens show for one spoken sentence. `translated` is null when translation failed. */
export interface Caption {
  speaker: string;
  original: string;
  translated: string | null;
  /** Language of the caption's main line. */
  lang: string;
}

export interface InterpreterDeps {
  speaker: Person;
  listener: Person;
  translate(input: { text: string; from: string; to: string; history: string[] }): Promise<string>;
  /** Speech for `text` in `voice`, as 16-bit mono PCM chunks. */
  speak(text: string, voice: string): AsyncIterable<Int16Array>;
  /** Plays PCM to the listener's translation track. */
  play(chunk: Int16Array): Promise<void>;
  caption(caption: Caption): Promise<void>;
  onError(err: Error): void;
}

const HISTORY = 6;
// Speech recognition sometimes returns only a filler word or punctuation; translating that wastes
// money and confuses the listener.
const FILLER = /^(?:um+|uh+|hm+|mm+|ah+|eh+|e+|a+)?[\s.,!?…-]*$/i;

/**
 * Interprets one person for the other: each finished sentence is translated (with the last few
 * lines as context), captioned for both, and spoken to the listener in the speaker's voice.
 * Sentences are handled one at a time in order. A failure costs one sentence, never the call.
 */
export function createInterpreter(deps: InterpreterDeps) {
  const history: string[] = [];
  let queue = Promise.resolve();
  const from = languageName(deps.speaker.lang);
  const to = languageName(deps.listener.lang);
  const fail = (err: unknown) => {
    deps.onError(err instanceof Error ? err : new Error(String(err)));
  };

  async function interpret(text: string) {
    let translated: string;
    try {
      translated = await deps.translate({ text, from, to, history: history.slice(-HISTORY) });
    } catch (err) {
      fail(err);
      await deps.caption({
        speaker: deps.speaker.userId,
        original: text,
        translated: null,
        lang: deps.speaker.lang,
      });
      return;
    } finally {
      history.push(text);
    }
    await deps.caption({
      speaker: deps.speaker.userId,
      original: text,
      translated,
      lang: deps.listener.lang,
    });
    try {
      for await (const chunk of deps.speak(translated, deps.speaker.voice)) await deps.play(chunk);
    } catch (err) {
      fail(err);
    }
  }

  return {
    /** Queues one finished sentence; resolves once it has been captioned and spoken. */
    say(text: string): Promise<void> {
      const clean = text.trim();
      if (FILLER.test(clean)) return queue;
      queue = queue.then(() => interpret(clean)).catch(fail);
      return queue;
    },
  };
}
