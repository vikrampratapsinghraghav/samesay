import { createContext, useContext, type ReactNode } from "react";
import type { CallMedia } from "./calls/call-media.ts";
import type { CallKitPort } from "./calls/callkit.ts";
import type { HapticsPort } from "./haptics/haptics.ts";
import type { NetworkPort } from "./network/network.ts";
import type { NotificationsPort } from "./notifications/message-push.ts";
import type { VoiceRecorder } from "./recorder/voice-recorder.ts";
import type { SharePort } from "./share/share.ts";

/**
 * Every native capability features may use, behind an interface. The app shell builds the real
 * ones; tests pass fakes (./fakes.ts). Features never import a native library directly.
 */
export type Ports = {
  /** Call rooms (LiveKit) and the phone's call screen (CallKit). */
  calls: { media: CallMedia; callKit: CallKitPort };
  haptics: HapticsPort;
  network: NetworkPort;
  notifications: NotificationsPort;
  /** A new random UUID, e.g. a message's clientId so a resend never doubles it. */
  newId: () => string;
  share: SharePort;
  /** A hook: expo-audio ties the recorder to the component using it. Same function for the app's life. */
  useVoiceRecorder: () => VoiceRecorder;
};

const PortsContext = createContext<Ports | null>(null);

export function PortsProvider({ ports, children }: { ports: Ports; children: ReactNode }) {
  return <PortsContext value={ports}>{children}</PortsContext>;
}

export function usePorts(): Ports {
  const ports = useContext(PortsContext);
  if (!ports) throw new Error("usePorts needs a PortsProvider above it");
  return ports;
}
