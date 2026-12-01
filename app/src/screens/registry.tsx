import type { ReactNode } from "react";

type ScreenEntry = {
  name: string;
  title: string;
  states: readonly string[];
  render: (state: string) => ReactNode;
};

/** Narrows a gallery state string to the screen's own state type. */
function pick<S extends string>(states: readonly S[], state: string): S {
  return states.find((s) => s === state) ?? (states[0] as S);
}

/** Every screen with its states, in the order of SPEC section 5. */
export const SCREENS: ScreenEntry[] = [];

export { pick };
