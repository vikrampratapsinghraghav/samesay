import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * A place in the app: a screen name from the screen registry. `state` (gallery only) forces
 * one of its fixed looks; without it the screen loads real data. `params` carry ids.
 */
export type Route = { screen: string; state?: string; params?: Record<string, string> };

type Nav = {
  route: Route;
  /** Open a screen. `replace` swaps the current one (tabs) instead of stacking it. */
  go: (route: Route, options?: { replace?: boolean }) => void;
  /** Back to the previous screen; does nothing on the first one. */
  back: () => void;
};

const NavContext = createContext<Nav>({
  route: { screen: "welcome" },
  go: () => undefined,
  back: () => undefined,
});

/**
 * In-memory navigation for the mock screens, so the app can be tapped through on a
 * phone, where there is no address bar. Real routing comes with the data wiring.
 */
export function NavProvider({ initial, children }: { initial: Route; children: ReactNode }) {
  const [stack, setStack] = useState<Route[]>([initial]);
  const go = useCallback((route: Route, options?: { replace?: boolean }) => {
    setStack((s) => (options?.replace ? [...s.slice(0, -1), route] : [...s, route]));
  }, []);
  const back = useCallback(() => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const route = stack.at(-1) ?? initial;
  const nav = useMemo(() => ({ route, go, back }), [route, go, back]);
  return <NavContext value={nav}>{children}</NavContext>;
}

/** Navigation for screens. Outside a NavProvider (tests, /design) every call does nothing. */
export function useNav(): Nav {
  return useContext(NavContext);
}
