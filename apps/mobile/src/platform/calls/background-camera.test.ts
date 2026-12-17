import { pauseCameraInBackground } from "./background-camera.ts";

function fakeAppState() {
  let onState: ((state: string) => void) | undefined;
  const remove = jest.fn();
  return {
    appState: {
      addEventListener: (_: "change", handler: (state: string) => void) => {
        onState = handler;
        return { remove };
      },
    },
    move: (state: string) => onState?.(state),
    remove,
  };
}

describe("pauseCameraInBackground", () => {
  it("turns a live camera off in the background and back on in front", () => {
    const { appState, move } = fakeAppState();
    const setCamera = jest.fn(() => Promise.resolve());
    pauseCameraInBackground({ appState, cameraOn: () => true, setCamera });
    move("background");
    move("active");
    expect(setCamera.mock.calls).toEqual([[false], [true]]);
  });

  it("leaves a camera you turned off alone", () => {
    const { appState, move } = fakeAppState();
    const setCamera = jest.fn(() => Promise.resolve());
    pauseCameraInBackground({ appState, cameraOn: () => false, setCamera });
    move("background");
    move("active");
    expect(setCamera).not.toHaveBeenCalled();
  });

  it("stops listening when the call ends", () => {
    const { appState, remove } = fakeAppState();
    const stop = pauseCameraInBackground({
      appState,
      cameraOn: () => true,
      setCamera: () => Promise.resolve(),
    });
    stop();
    expect(remove).toHaveBeenCalled();
  });
});
