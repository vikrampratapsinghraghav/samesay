# 0008: End-to-end flows run against the mock backend

## Status

Accepted (M8).

## Context

The Maestro flows (sign-in, chat with translation, search, call start) need a simulator build in
CI. Running them against the live dev backend needs real SMS test numbers in Supabase, a deployed
backend from this branch, LiveKit and the translator, and secrets in CI. A failure would then be
as likely to be the network as the app.

## Decision

- CI builds the app with `EXPO_PUBLIC_API_MODE=mock`: the in-memory backend in `@samesay/core`.
  It accepts any phone number with code `123456`, so the flows use the test number
  +998 90 000 0001.
- In mock mode the app's calls use in-memory media (`createNativePorts({ mock: true })`), since
  there is no LiveKit server to join. CallKit stays real.
- The live path (two real iPhones, VoIP push, LiveKit, translation) is checked by hand with the
  test numbers +971 50 000 0001, +971 50 000 0002 and +998 90 000 0001.

## Consequences

- The flows test the app's screens and navigation, not the backend or the network.
- No secrets in the mobile CI workflow.
- Real calls, push and translation still need the manual checklist on two phones.
