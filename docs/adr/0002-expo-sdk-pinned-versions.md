# 0002: Expo SDK packages use the versions the SDK pins

Status: accepted (2026-12-10)

## Context
The rule is "pin exact versions of the latest stable release". Expo SDK 58 is built and tested against specific versions of React Native (0.88.2), React (19.3.0) and its `expo-*` modules; mixing in newer ones breaks native builds.

## Decision
- Pin every package exactly. For `expo`, `expo-*`, `react`, `react-native` and React Native libraries, use the version Expo SDK 58 pins (`npx expo install --check`), even when npm has a newer one.
- Everything else (zod, TanStack Query, Supabase, LiveKit, CallKeep, test tools) uses the latest stable release, a day old or more.
- `packages/core` keeps React as a peer; Metro and Jest resolve React, React Native, TanStack Query and Supabase to the app's single copy.

## Consequences
Upgrades happen one Expo SDK at a time.
