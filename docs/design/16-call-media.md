# 16. Call media: real audio and video in the app

Calls already ring, answer and end. This adds the part in between: both people hear and see each other. Translation comes later; the translator joins the same room when it's deployed, with no app change.

## How a call connects

```
LiveCall (screen)
  │  state from useCall (Realtime)
  ▼
useCallRoom(call)            joins while you should be in the room, leaves when you shouldn't
  │  api.joinCall ──► POST /api/calls/:id/join ──► { token, url }
  ▼
CallMedia.join(...)          services.media: LiveKit in live mode, a fake in mock mode and tests
  │
  ▼
LiveKit room                 mic on; camera on for video calls; remote audio plays by itself
```

- **When you're in the room:** the caller from the moment they start the call (so the line is ready when they answer); the callee once the call is accepted. Anything else (ended, declined, missed, cancelled, leaving the screen) leaves the room.
- **Controls:** mute, camera on and off, flip camera, end. Live calls hide captions, translation and speaker until those work for real (no dead buttons).
- **What you see:**
  - your camera in the small window;
  - their camera full screen, or their initial when their camera is off;
  - "Reconnecting…" while LiveKit reconnects;
  - "Tap to turn on sound" when the browser blocks audio until a tap.
- **Errors:** a refused mic or camera says how to allow it in Settings; a failed join says why. Both offer Try again, and the call itself stays up.

## Folders

- `src/calls/call-media.ts`: the `CallMedia` and `CallRoom` types (what the screen can do with a room).
- `src/calls/livekit-media.ts`: `CallMedia` on `livekit-client`. The only file that imports it.
- `src/calls/fake-media.ts`: for mock mode and tests; records what was asked of it.
- `src/calls/room-video.tsx`: a `<video>` showing your camera or theirs.
- `src/api/hooks/call-room.ts`: `useCallRoom`, the join and leave rules above.

## Phones

- **iPhone:** `Info.plist` gets `NSMicrophoneUsageDescription` and `NSCameraUsageDescription`. WKWebView does WebRTC; Capacitor allows inline playback without a tap.
- **Android:** the manifest gets `RECORD_AUDIO`, `CAMERA` and `MODIFY_AUDIO_SETTINGS`. The WebView grants the page's request once the app has the permission.
- **Later (step 4 of 08-app.md):** CallKit, VoIP push and locked-phone ringing on iPhone.

## Not in this change

Translation and captions, ringback tone, speaker and earpiece switching, screen sharing.
