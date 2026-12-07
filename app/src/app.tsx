import { lazy, Suspense, useCallback } from "react";
import { useIncomingCalls } from "./api/hooks/calls.ts";
import { usePushRegistration } from "./api/hooks/devices.ts";
import { useStayOnline } from "./api/hooks/presence.ts";
import { ServicesProvider } from "./api/provider.tsx";
import { createServices, type Services } from "./api/services.ts";
import { NavProvider, useNav, type Route } from "./lib/nav.tsx";
import { ScreenErrorBoundary } from "./components/ui/screen-error-boundary.tsx";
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
  const { go } = useNav();
  const ring = useCallback(
    (callId: string) => {
      go({ screen: "incoming-call", params: { callId } });
    },
    [go],
  );
  useIncomingCalls(ring);
  return null;
}

/** Stays in the "online" presence channel while the app is open, so others see the green dot. */
function StayOnline() {
  useStayOnline();
  return null;
}

/** Registers this phone for push once someone is signed in (checked again on each screen). */
function PushRegistration() {
  const { route } = useNav();
  usePushRegistration(route.screen);
  return null;
}

function CurrentScreen() {
  const { route, go } = useNav();
  const toChats = useCallback(() => {
    go({ screen: "chats" }, { replace: true });
  }, [go]);
  const entry = SCREENS.find((s) => s.name === route.screen);
  if (!entry) return <ScreenGallery />;
  // A new key per screen, state and ids so local UI (switches, sheets) starts fresh. The boundary
  // sits inside the keyed div, so moving to another screen also clears an earlier failure.
  const key = `${entry.name}/${route.state ?? ""}/${JSON.stringify(route.params ?? {})}`;
  return (
    <div key={key} style={{ display: "contents" }}>
      <ScreenErrorBoundary onRecover={toChats}>{entry.render(route.state)}</ScreenErrorBoundary>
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
        <PushRegistration />
        <CurrentScreen />
      </NavProvider>
    </ServicesProvider>
  );
}
