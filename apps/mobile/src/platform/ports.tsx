import { createContext, useContext, type ReactNode } from "react";
import type { HapticsPort } from "./haptics/haptics.ts";
import type { NetworkPort } from "./network/network.ts";

/**
 * Every native capability features may use, behind an interface. The app shell builds the real
 * ones; tests pass fakes (./fakes.ts). Features never import a native library directly.
 */
export type Ports = {
  haptics: HapticsPort;
  network: NetworkPort;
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
