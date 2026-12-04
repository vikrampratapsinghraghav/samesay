# Design 14: Your own voice (voice cloning, A3)

Status: **built without a provider**. Every endpoint works; `POST` answers 503 "Voice cloning isn't available yet" until the owner picks a provider and its key is set. Shapes are in `docs/api/API.md`.

```
POST /api/me/voice (audio + consent) ─▶ start_voice_clone() ── row: processing ──▶ 202 { voice }
                                            │ (in the background, 60 s cap)
                                            ▼
                         VoiceCloner.create(audio) ──▶ finish_voice_clone(attempt, voiceId | null)
                                                          ready: profiles.voice_id = new id, old id deleted at the provider
                                                          failed: nothing else changes
calls: the translator speaks with profiles.voice_id (already wired), else the standard voice
```

## Rules

- **Who:** signed-in people with a phone number. Guests get 403 "Sign in with your phone number to use your own voice".
- **Consent:** the form must carry `consent: "true"`; the time is stored (`voice_clones.consent_at`). Without it: 400.
- **Audio:** one file, `audio/mp4`, `audio/x-m4a`, `audio/webm`, `audio/wav` or `audio/x-wav`, 1 KB to 10 MB. Length (30 s to 3 min) is checked by the app and by the provider. The audio is sent to the provider and never stored by us.
- **Cost:** at most 3 clone attempts per person per day (429). The `voiceCloning` kill switch off: 503.
- **One voice per person.** A new upload replaces the old voice once the new one is ready; until then calls keep the old one.
- **First writer wins:** each upload has an attempt id. A result for an attempt that was replaced or deleted meanwhile is thrown away (and that new voice deleted at the provider).
- **Nothing stays stuck:** a voice still `processing` after 10 minutes reads as `failed`; uploading again starts over.
- **Delete:** `DELETE /api/me/voice` clears it at once (calls fall back to the standard voice), then deletes it at the provider (queued and retried if that fails). Deleting the account does the same first.
- **Nothing read too early:** sign-in, the switch, a provider being configured, guest and tries-left checks all run before the upload is read; only then does the 10 MB limit apply. Signed-out callers can't make us hold a big body.
- **No voice lost at the provider:** every provider voice we drop (replaced, deleted, account deleted, superseded, or finished after its 60 s ran out) is written to `voice_deletions` in the same transaction, then deleted at once; if the provider is down, the scheduled sweep retries. A timed-out clone is aborted (`AbortSignal`).
- **Deleting the account** queues the voice and drops the attempt in `delete_account()`; a clone finishing afterwards is refused (SUPERSEDED) and deleted.
- **Locks:** voice functions lock `profiles`, then `voice_clones`, so they can't deadlock.
- **Logs:** user id, attempt id, status, and only the error's name. Never audio, never the provider's voice id.

## Provider

`domain/voice-cloner.ts` is the interface (`create`, `remove`). No implementation is wired: choosing one (e.g. ElevenLabs) is the owner's call because it costs money. Adding it is one file in `services/` plus its key in `config/env.ts`, passed as `cloner` in `index.ts`.
