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

## Build machines (added in M8)

Expo SDK 58 needs Xcode 26.4 or newer: Xcode 26.3's Swift compiler rejects `expo-modules-jsi` ("sending 'slot' risks causing data races"). GitHub's `macos-15` runners stop at Xcode 26.3, so the mobile CI and TestFlight workflows run on `macos-26` with the latest stable Xcode, not the `macos-15` first planned.
