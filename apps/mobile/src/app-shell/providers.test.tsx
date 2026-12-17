import { useServices } from "@samesay/core";
import { screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { usePorts } from "../platform/index.ts";
import { useTheme } from "../ui/index.ts";
import { useAppServices } from "./use-app-services.tsx";
import { renderApp } from "./testing.tsx";

function Probe() {
  const core = useServices();
  const app = useAppServices();
  const ports = usePorts();
  const theme = useTheme();
  return (
    <Text>
      {[app.mode, core.deviceId(), typeof ports.haptics.tap, theme.dark ? "dark" : "light"].join(
        " ",
      )}
    </Text>
  );
}

describe("AppProviders", () => {
  it("gives screens the services, native ports and theme", async () => {
    await renderApp(<Probe />);
    expect(screen.getByText("mock test-device function light")).toBeOnTheScreen();
  });
});
