import { screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { useOnboarding } from "../../../app-shell/index.ts";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { SetupScreen } from "./setup-screen.tsx";

function WithFlag() {
  const onboarding = useOnboarding();
  return (
    <>
      <Text>{onboarding.active ? "onboarding" : "done"}</Text>
      <Text
        onPress={() => {
          onboarding.setActive(true);
        }}
      >
        start
      </Text>
      <SetupScreen />
    </>
  );
}

describe("SetupScreen", () => {
  it("saves the language you pick and finishes onboarding", async () => {
    const services = createTestServices({ newAccount: true });
    await renderApp(<WithFlag />, { services });
    await userEvent.press(screen.getByText("start"));
    await userEvent.press(await screen.findByRole("button", { name: "I speak: English" }));
    await userEvent.press(screen.getByRole("radio", { name: "Oʻzbekcha" }));
    expect(screen.getByText(/Xayrli tong/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("done")).toBeOnTheScreen();
    expect((await services.api.getMe()).lang).toBe("uz");
  });

  it("hides the voice when voice cloning is switched off", async () => {
    const services = createTestServices({ newAccount: true });
    jest
      .spyOn(services.api, "getFeatures")
      .mockResolvedValue({ calls: true, translation: true, voiceCloning: false });
    await renderApp(<SetupScreen />, { services });
    await screen.findByRole("button", { name: "I speak: English" });
    expect(await screen.findByRole("button", { name: "Continue" })).toBeOnTheScreen();
    expect(screen.queryByText("Your voice")).toBeNull();
  });
});
