# 0004: Incoming calls use PushKit and CallKit, owned by native code from launch

Status: accepted (2026-12-10)

## Context
Calls must ring when the app is closed or the phone is locked. iOS only wakes a killed app for a PushKit VoIP push, and since iOS 13 the app must report every VoIP push to CallKit before the push handler returns, or iOS stops delivering them. JavaScript isn't running yet when a killed app is woken.

## Decision
- Libraries: `react-native-callkeep` 4.6.1 (CallKit), `react-native-voip-push-notification` 3.4.0 (PushKit events), `@config-plugins/react-native-callkeep`.
- Our config plugin `plugins/with-calls.js` adds background modes `voip`, `audio`, `remote-notification` and the Objective-C file `plugins/ios/SamesayPushKit.m` to the app target.
- `SamesayPushKit` owns the `PKPushRegistry` from app launch, sets up CallKeep, forwards the token and pushes to the VoIP library's JS events, and reports each push to CallKit natively. A `stop` push for a call it doesn't know is reported and ended at once (iOS requires a report).
- JavaScript never calls `registerVoipToken()` (it would create a second registry); it listens for the `register`, `didLoadWithEvents` and `notification` events.
- The CallKit UUID is the lowercased call id. The app registers the VoIP token with `POST /api/devices` (purpose `calls`); the backend's push ringer sends `{event: ring|stop, callId, code, type, callerName}` to topic `com.vikrampratap.voicebridge.voip`.
- Answer → `POST /api/calls/:id/answer` → join the LiveKit room; decline or end → decline, cancel or end by state. The audio session starts on CallKit's activation.

## Consequences
- The backend needs `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC` (`com.vikrampratap.voicebridge.voip`) in Vercel.
- Ringing can only be fully tested on real iPhones (simulators get no VoIP pushes).
