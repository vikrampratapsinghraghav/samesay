/** "speaking" once a sentence starts, "end" when it's over, "none" otherwise. */
export type UtteranceEvent = "none" | "speaking" | "end";

// Loudness (RMS of 16-bit samples) above which a frame counts as voice. The phone's own noise
// suppression runs first, so room noise is already low by the time audio reaches us.
const VOICE_RMS = 600;
const MIN_SPEECH_MS = 200;
const END_SILENCE_MS = 700;
const MAX_UTTERANCE_MS = 15_000;

function rms(samples: Int16Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}

/**
 * Finds where one spoken sentence ends, from 16-bit mono frames: voice for 200 ms starts it,
 * 700 ms of quiet ends it, and anything longer than 15 s is cut so captions keep up.
 */
export function createUtteranceDetector({ sampleRate }: { sampleRate: number }) {
  let voicedMs = 0;
  let quietMs = 0;
  let speakingMs = 0;
  let speaking = false;

  return {
    push(frame: Int16Array): UtteranceEvent {
      const ms = (frame.length / sampleRate) * 1000;
      const voiced = rms(frame) >= VOICE_RMS;
      if (!speaking) {
        voicedMs = voiced ? voicedMs + ms : 0;
        if (voicedMs < MIN_SPEECH_MS) return "none";
        speaking = true;
        speakingMs = voicedMs;
        quietMs = 0;
        return "speaking";
      }
      speakingMs += ms;
      quietMs = voiced ? 0 : quietMs + ms;
      if (quietMs >= END_SILENCE_MS || speakingMs >= MAX_UTTERANCE_MS) {
        // A cut monologue keeps going: the next sentence starts right away.
        speaking = voiced && speakingMs >= MAX_UTTERANCE_MS;
        speakingMs = 0;
        voicedMs = 0;
        quietMs = 0;
        return "end";
      }
      return "none";
    },
  };
}
