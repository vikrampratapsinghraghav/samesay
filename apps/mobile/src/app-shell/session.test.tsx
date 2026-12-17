import { createMockAuth } from "@samesay/core/mock";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { useGate, useOnboarding } from "./session.tsx";
import { createTestServices, renderApp } from "./testing.tsx";

function ShowGate() {
  const gate = useGate();
  const onboarding = useOnboarding();
  return (
    <Text
      onPress={() => {
        onboarding.setActive(!onboarding.active);
      }}
    >
      {gate}
    </Text>
  );
}

describe("useGate", () => {
  it("lets a signed-in person with a profile into the app", async () => {
    await renderApp(<ShowGate />);
    expect(await screen.findByText("ready")).toBeOnTheScreen();
  });

  it("sends a signed-out person to sign in", async () => {
    const auth = createMockAuth();
    await auth.signOut();
    await renderApp(<ShowGate />, { services: createTestServices({ auth }) });
    expect(await screen.findByText("signed-out")).toBeOnTheScreen();
  });

  it("sends a new account (placeholder name) to onboarding", async () => {
    await renderApp(<ShowGate />, {
      services: createTestServices({ newAccount: true }),
    });
    expect(await screen.findByText("onboarding")).toBeOnTheScreen();
  });

  it("keeps onboarding open while it is in progress", async () => {
    await renderApp(<ShowGate />);
    await fireEvent.press(await screen.findByText("ready"));
    expect(screen.getByText("onboarding")).toBeOnTheScreen();
  });

  it("goes back to sign-in after signing out", async () => {
    const services = createTestServices();
    await renderApp(<ShowGate />, { services });
    await screen.findByText("ready");
    await act(() => services.auth.signOut());
    expect(screen.getByText("signed-out")).toBeOnTheScreen();
  });
});
