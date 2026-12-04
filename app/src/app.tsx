import { lazy, Suspense, useEffect } from "react";
import { ServicesProvider, useServices } from "./api/provider.tsx";
import { createServices, type Services } from "./api/services.ts";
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

let shared: Services | undefined;
/** One set of services for the app's lifetime. */
function defaultServices(): Services {
  shared ??= createServices();
  return shared;
}

/** Someone rings you: show the incoming-call screen, wherever you are. */
function IncomingCalls() {
  const { live, auth } = useServices();
  const { go } = useNav();
  useEffect(
    () =>
      live.onCalls((call) => {
        if (call.state === "ringing" && call.calleeId === auth.userId()) {
          go({ screen: "incoming-call", params: { callId: call.id } });
        }
      }),
    [auth, go, live],
  );
  return null;
}

/** Stays in the "online" presence channel while the app is open, so others see the green dot. */
function StayOnline() {
  const { live } = useServices();
  useEffect(
    () =>
      live.onOnline(() => {
        // Joining is the point; screens read who is online themselves.
      }),
    [live],
  );
  return null;
}

function CurrentScreen() {
  const { route } = useNav();
  const entry = SCREENS.find((s) => s.name === route.screen);
  if (!entry) return <ScreenGallery />;
  // A new key per screen, state and ids so local UI (switches, sheets) starts fresh.
  const key = `${entry.name}/${route.state ?? ""}/${JSON.stringify(route.params ?? {})}`;
  return (
    <div key={key} style={{ display: "contents" }}>
      {entry.render(route.state)}
    </div>
  );
}

/** Picks the page from the URL, then the mock screens navigate in memory. */
export function App({
  path = window.location.pathname,
  services = defaultServices(),
}: {
  path?: string;
  services?: Services;
}) {
  if (DesignPage && path === "/design") {
    return (
      <Suspense>
        <DesignPage />
      </Suspense>
    );
  }
  return (
    <ServicesProvider services={services}>
      <NavProvider initial={routeFromPath(path)}>
        <IncomingCalls />
        <StayOnline />
        <CurrentScreen />
      </NavProvider>
    </ServicesProvider>
  );
}
