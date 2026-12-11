import type { ExpoConfig } from "expo/config";

/**
 * The Samesay iPhone app. Same bundle id, team and App Store listing as the Capacitor app it
 * replaces (docs/adr/0001-native-app-react-native-expo.md). Public settings only: no secrets.
 */
const BUNDLE_ID = "com.vikrampratap.voicebridge";
const APPLE_TEAM_ID = "6SS66MSQXJ";
/** CI sets 2000 + the GitHub run number, so every upload is a new build. */
const BUILD_NUMBER = process.env["IOS_BUILD_NUMBER"] ?? "2000";

const config: ExpoConfig = {
  name: "Samesay",
  slug: "samesay",
  scheme: "samesay",
  version: "2.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  platforms: ["ios", "android"],
  ios: {
    bundleIdentifier: BUNDLE_ID,
    appleTeamId: APPLE_TEAM_ID,
    buildNumber: BUILD_NUMBER,
    // The live App Store version runs on iPad too; an update may not drop it (QA1623).
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      NSMicrophoneUsageDescription:
        "Samesay uses the microphone for calls and to record your voice.",
      NSCameraUsageDescription: "Samesay uses the camera for video calls.",
      // HTTPS only: no App Transport Security exceptions.
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false },
    },
  },
  android: { package: BUNDLE_ID },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-splash-screen",
      {
        image: "./assets/icon.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: "#FFFFFF",
      },
    ],
    ["expo-notifications", { mode: "production" }],
    [
      "expo-audio",
      {
        microphonePermission: "Samesay uses the microphone for calls and to record your voice.",
      },
    ],
    "@livekit/react-native-expo-plugin",
    "@config-plugins/react-native-webrtc",
    "@config-plugins/react-native-callkeep",
    "./plugins/with-calls.js",
  ],
  experiments: { typedRoutes: true },
};

export default config;
