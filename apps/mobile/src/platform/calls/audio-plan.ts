import { translationTrackName } from "@samesay/contracts";

const TRANSLATION_PREFIX = translationTrackName("");

/** One remote audio track: its name and whether it comes from the translator. */
export type AudioTrackInfo = { name: string };

/**
 * Which remote audio tracks to hear. Your own translation track while translation is on and the
 * translator is there; otherwise their voice as they said it. Never someone else's translation.
 */
export function audioToHear(
  tracks: readonly AudioTrackInfo[],
  me: string,
  translate: boolean,
): Set<string> {
  const mine = translationTrackName(me);
  const translated = translate && tracks.some((t) => t.name === mine);
  const hear = new Set<string>();
  for (const { name } of tracks) {
    if (name === mine) {
      if (translated) hear.add(name);
    } else if (!name.startsWith(TRANSLATION_PREFIX) && !translated) {
      hear.add(name);
    }
  }
  return hear;
}
