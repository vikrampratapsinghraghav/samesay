import { describe, expect, it } from "vitest";
import type { Person } from "./call-plan.js";
import type { Caption } from "@samesay/contracts";
import { createInterpreter } from "./interpreter.js";

const VIKRAM: Person = { userId: "vikram", lang: "en", voice: "voice-v" };
const ANNA: Person = { userId: "anna", lang: "uz", voice: "voice-a" };

function setup({ failTranslate = false, failSpeak = false } = {}) {
  const captions: Caption[] = [];
  const played: string[] = [];
  const translated: { text: string; from: string; to: string; history: string[] }[] = [];
  const errors: string[] = [];
  const interpreter = createInterpreter({
    speaker: VIKRAM,
    listener: ANNA,
    translate: (input) => {
      translated.push(input);
      return failTranslate
        ? Promise.reject(new Error("claude down"))
        : Promise.resolve(`uz(${input.text})`);
    },
    speak: async function* (text, voice) {
      if (failSpeak) throw new Error("tts down");
      await Promise.resolve();
      yield Int16Array.from([1, 2]);
      played.push(`${voice}:${text}`);
    },
    play: () => Promise.resolve(),
    caption: (c) => {
      captions.push(c);
      return Promise.resolve();
    },
    onError: (err) => errors.push(err.message),
  });
  return { interpreter, captions, played, translated, errors };
}

describe("interpreter", () => {
  it("translates a sentence, captions it for both, and says it in the speaker's voice", async () => {
    const { interpreter, captions, played, translated } = setup();
    await interpreter.say("Hello, how are you?");
    expect(translated[0]).toMatchObject({
      text: "Hello, how are you?",
      from: "English",
      to: "Uzbek",
    });
    expect(captions).toEqual([
      {
        speaker: "vikram",
        original: "Hello, how are you?",
        translated: "uz(Hello, how are you?)",
        lang: "uz",
      },
    ]);
    expect(played).toEqual(["voice-v:uz(Hello, how are you?)"]);
  });

  it("sentences come out in the order they were said, never overlapping", async () => {
    const { interpreter, played } = setup();
    await Promise.all([interpreter.say("one"), interpreter.say("two"), interpreter.say("three")]);
    expect(played).toEqual(["voice-v:uz(one)", "voice-v:uz(two)", "voice-v:uz(three)"]);
  });

  it("gives the translator the last few lines as context", async () => {
    const { interpreter, translated } = setup();
    const lines = ["one", "two", "three", "four", "five", "six", "seven", "eight"];
    for (const line of lines) await interpreter.say(line);
    expect(translated.at(-1)?.history).toEqual(["two", "three", "four", "five", "six", "seven"]);
  });

  it("ignores empty or filler-only text", async () => {
    const { interpreter, translated } = setup();
    await interpreter.say("  ");
    await interpreter.say("um");
    await interpreter.say("...");
    expect(translated).toEqual([]);
  });

  it("if translation fails, the listener still sees the original and the call goes on", async () => {
    const { interpreter, captions, played, errors } = setup({ failTranslate: true });
    await interpreter.say("Hello");
    expect(captions).toEqual([
      { speaker: "vikram", original: "Hello", translated: null, lang: "en" },
    ]);
    expect(played).toEqual([]);
    expect(errors).toEqual(["claude down"]);
  });

  it("if the voice fails, the caption is still there", async () => {
    const { interpreter, captions, errors } = setup({ failSpeak: true });
    await interpreter.say("Hello");
    expect(captions[0]?.translated).toBe("uz(Hello)");
    expect(errors).toEqual(["tts down"]);
  });
});
