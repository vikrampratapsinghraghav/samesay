// Test setup. Safe areas come from the library's own test mock (no native view in Jest).
// Everything else native is reached only through src/platform, whose fakes tests pass in.
import mockSafeAreaContext from "react-native-safe-area-context/jest/mock";

jest.mock("react-native-safe-area-context", () => mockSafeAreaContext);

// expo-audio needs its native module at import; tests use the fake recorder port instead.
jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  useAudioRecorder: jest.fn(),
}));

// expo-notifications registers native listeners at import; tests pass a fake engine instead.
jest.mock("expo-notifications", () => ({
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false })),
  getDevicePushTokenAsync: jest.fn(),
  getLastNotificationResponse: jest.fn(() => null),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  setNotificationHandler: jest.fn(),
}));

// CallKit and PushKit talk to native modules at import; tests pass fake engines instead.
jest.mock("react-native-callkeep", () => ({
  addEventListener: jest.fn(),
  getInitialEvents: jest.fn(() => Promise.resolve([])),
  clearInitialEvents: jest.fn(),
}));
jest.mock("react-native-voip-push-notification", () => ({ addEventListener: jest.fn() }));
// LiveKit's globals and audio session are native; platform/calls tests pass their own room.
jest.mock("@livekit/react-native", () => ({
  registerGlobals: jest.fn(),
  AudioSession: {},
  VideoTrack: () => null,
}));
jest.mock("@livekit/react-native-webrtc", () => ({
  RTCAudioSession: { audioSessionDidActivate: jest.fn(), audioSessionDidDeactivate: jest.fn() },
}));
