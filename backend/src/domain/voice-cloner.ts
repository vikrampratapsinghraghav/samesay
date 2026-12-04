/**
 * A voice-cloning provider (Design 14). No implementation is wired yet: picking one costs money,
 * so it's the owner's call. An implementation validates the provider's answers with zod and
 * caps each call with a timeout, like `services/chat-translate.ts`; it lives in services/.
 */
export interface VoiceCloner {
  /** Clones a voice from one recording; resolves with the provider's voice id. */
  create(input: { audio: Uint8Array; mimeType: string }): Promise<{ voiceId: string }>;
  /** Deletes a voice at the provider. A voice that's already gone is not an error. */
  remove(voiceId: string): Promise<void>;
}
