import { AppState } from "react-native";

type Foreground = {
  addEventListener: (type: "change", handler: (state: string) => void) => { remove: () => void };
};

/**
 * iOS stops the camera when the app leaves the front, so the other person would see a frozen
 * frame. Turn a live camera off then, and back on when you return. Returns the stop function.
 */
export function pauseCameraInBackground({
  cameraOn,
  setCamera,
  appState = AppState,
}: {
  cameraOn: () => boolean;
  setCamera: (on: boolean) => Promise<void>;
  appState?: Foreground;
}): () => void {
  let paused = false;
  const subscription = appState.addEventListener("change", (state) => {
    if (state === "background" && cameraOn()) {
      paused = true;
      void setCamera(false).catch(() => undefined);
    } else if (state === "active" && paused) {
      paused = false;
      void setCamera(true).catch(() => undefined);
    }
  });
  return () => {
    subscription.remove();
  };
}
