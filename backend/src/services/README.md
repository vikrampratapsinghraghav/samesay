# services

External API adapters (Claude, ElevenLabs, LiveKit, Twilio Verify, APNs) arrive in Phase 2.

Each adapter: an interface in `domain/` or next to the feature that uses it, one implementation here, a timeout on every call, zod validation of every response, and typed errors. Features depend on the interface, never on the implementation.
