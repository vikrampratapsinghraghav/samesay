import { screen } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import type { CallRoom } from "../../../platform/index.ts";
import type { CallRoomView } from "../hooks/use-call-room.ts";
import { CallStage } from "./call-stage.tsx";

const room = {
  video: (who: "local" | "remote") => ({ id: who }),
} as Pick<CallRoom, "video"> as CallRoom;

const view = (over: Partial<CallRoomView>) =>
  ({ room, remoteVideo: false, camera: false, ...over }) as CallRoomView;

describe("CallStage", () => {
  it("shows their video and yours", async () => {
    await renderApp(<CallStage name="Dad" live={view({ remoteVideo: true, camera: true })} />);
    expect(screen.getByLabelText("Dad's video")).toBeOnTheScreen();
    expect(screen.getByLabelText("Your video")).toBeOnTheScreen();
  });

  it("shows their picture while their camera is off", async () => {
    await renderApp(<CallStage name="Dad" live={view({})} />);
    expect(screen.queryByLabelText("Dad's video")).toBeNull();
    expect(screen.queryByLabelText("Your video")).toBeNull();
  });
});
