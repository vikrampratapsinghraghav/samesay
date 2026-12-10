import { useMe } from "@samesay/core";
import { screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { createTestServices, renderApp, renderAppHook } from "./testing.tsx";

function Name() {
  const me = useMe();
  return <Text>{me.data?.name ?? "…"}</Text>;
}

describe("renderApp", () => {
  it("renders with mock services that answer at once", async () => {
    await renderApp(<Name />);
    expect(await screen.findByText("Vikram")).toBeOnTheScreen();
  });

  it("can start as a brand-new account", async () => {
    await renderApp(<Name />, {
      services: createTestServices({ newAccount: true }),
    });
    expect(await screen.findByText("Guest")).toBeOnTheScreen();
  });
});

describe("renderAppHook", () => {
  it("runs a hook with the app's services", async () => {
    const { result } = await renderAppHook(() => useMe());
    await waitFor(() => {
      expect(result.current.data?.username).toBe("vikram");
    });
  });
});
