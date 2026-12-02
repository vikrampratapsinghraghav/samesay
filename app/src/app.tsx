import { lazy, Suspense } from "react";
import { NavProvider, useNav, type Route } from "./lib/nav.tsx";
import { ScreenGallery } from "./screens/gallery.tsx";
import { SCREENS } from "./screens/registry.tsx";

// Dev-only: import.meta.env.DEV is false in builds, so this is left out of the app bundle.
const DesignPage = import.meta.env.DEV
  ? lazy(() => import("./design-page/design-page.tsx").then((m) => ({ default: m.DesignPage })))
  : null;

/** /screens opens the gallery, /screens/<name>/<state> one screen; anything else Welcome. */
export function routeFromPath(path: string): Route {
  const [, first, screen, state] = path.split("/");
  if (first !== "screens") return { screen: "welcome" };
  if (!screen) return { screen: "gallery" };
  return state ? { screen, state } : { screen };
}

function CurrentScreen() {
  const { route } = useNav();
  const entry = SCREENS.find((s) => s.name === route.screen);
  if (!entry) return <ScreenGallery />;
  const state = entry.states.find((s) => s === route.state) ?? entry.states[0] ?? "";
  // A new key per screen and state so local UI (switches, sheets) starts fresh.
  return (
    <div key={`${entry.name}/${state}`} style={{ display: "contents" }}>
      {entry.render(state)}
    </div>
  );
}

/** Picks the page from the URL, then the mock screens navigate in memory. */
export function App({ path = window.location.pathname }: { path?: string }) {
  if (DesignPage && path === "/design") {
    return (
      <Suspense>
        <DesignPage />
      </Suspense>
    );
  }
  return (
    <NavProvider initial={routeFromPath(path)}>
      <CurrentScreen />
    </NavProvider>
  );
}
