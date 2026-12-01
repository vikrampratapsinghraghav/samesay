import { lazy, Suspense } from "react";
import { WelcomeScreen } from "./screens/welcome-screen.tsx";

// Dev-only pages: import.meta.env.DEV is false in builds, so these are left out of the app bundle.
const DesignPage = import.meta.env.DEV
  ? lazy(() => import("./design-page/design-page.tsx").then((m) => ({ default: m.DesignPage })))
  : null;
const ScreenGallery = import.meta.env.DEV
  ? lazy(() => import("./screens/gallery.tsx").then((m) => ({ default: m.ScreenGallery })))
  : null;

/** Picks the page from the URL. Real navigation comes with the data wiring. */
export function App({ path = window.location.pathname }: { path?: string }) {
  if (DesignPage && path === "/design") {
    return (
      <Suspense>
        <DesignPage />
      </Suspense>
    );
  }
  if (ScreenGallery && path.startsWith("/screens")) {
    return (
      <Suspense>
        <ScreenGallery path={path} />
      </Suspense>
    );
  }
  return <WelcomeScreen />;
}
