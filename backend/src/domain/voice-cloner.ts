/**
 * A voice-cloning provider (Design 14). No implementation is wired yet: picking one costs money,
 * so it's the owner's call. An implementation validates the provider's answers with zod and
 * caps each call with a timeout, like `services/chat-translate.ts`; it lives in services/.
 */
export interface VoiceCloner {
  /**
   * Clones a voice from one recording; resolves with the provider's voice id. Stops when
   * `signal` aborts (the caller's time ran out).
   */
  create(input: {
    audio: Uint8Array;
    mimeType: string;
    signal: AbortSignal;
  }): Promise<{ voiceId: string }>;
  /**
   * Deletes a voice at the provider. A voice that's already gone is not an error. Errors it
   * throws must not carry the voice id (they get logged).
   */
  remove(voiceId: string): Promise<void>;
}
