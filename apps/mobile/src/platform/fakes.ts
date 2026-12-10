import type { Ports } from "./ports.tsx";

/** Native capabilities that do nothing (or what a test tells them): for tests and mock mode. */
export function createFakePorts(overrides: Partial<Ports> = {}): Ports {
  return {
    haptics: {
      tap: () => undefined,
      success: () => undefined,
      warning: () => undefined,
    },
    network: {
      onChange: (listener) => {
        listener(true);
        return () => undefined;
      },
    },
    ...overrides,
  };
}
