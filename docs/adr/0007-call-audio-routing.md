# 0007: What you hear in a call

Status: accepted (2026-12-10)

## Context

The translator publishes one audio track per listener (`translation:<userId>`) into the call room, next to each person's own microphone. If the app subscribed to everything, you would hear their voice, its translation for you, and your own words translated for them, all at once. The translator may also be missing (not deployed, translation switched off, budget used up).

## Decision

- The app joins with `autoSubscribe: false` and picks tracks itself (`src/platform/calls/audio-plan.ts`):
  - translation on and `translation:<me>` present: hear only that track;
  - otherwise: hear their microphone as they said it;
  - never someone else's translation track. Cameras are always subscribed.
- The choice is made again whenever a track is published or removed, or you switch Translate on or off.
- When the translator says `limit-reached`, the app switches to the original voice and tells you.
- Speaker: on for video calls, earpiece for voice calls; the Speaker button switches it (`AudioSession.selectAudioOutput`).

## Consequences

- A call works without the translator: you hear each other directly.
- Not checked on real iPhones yet: CallKit's audio session handover with LiveKit (`AudioSession.startAudioSession` on join) needs testing on two phones.
