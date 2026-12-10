/** Native adapters behind interfaces. Features use `usePorts()`; tests use `createFakePorts()`. */
export { createFakePorts } from "./fakes.ts";
export { createNativePorts } from "./native-ports.ts";
export { PortsProvider, usePorts, type Ports } from "./ports.tsx";
export type { HapticsPort } from "./haptics/haptics.ts";
export type { NetworkPort } from "./network/network.ts";
