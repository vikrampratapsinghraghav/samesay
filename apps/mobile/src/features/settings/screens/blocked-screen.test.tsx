import { ApiError } from "@samesay/core";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { BlockedScreen } from "./blocked-screen.tsx";

const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack }) }));

describe("BlockedScreen", () => {
  it("lists blocked people and unblocks", async () => {
    const services = createTestServices();
    const [chat] = await services.api.listConversations();
    await services.api.block(chat?.other.id ?? "");
    await renderApp(<BlockedScreen />, { services });
    await userEvent.press(await screen.findByRole("button", { name: "Unblock" }));
    expect(await screen.findByText("No one is blocked")).toBeOnTheScreen();
    await waitFor(async () => {
      expect(await services.api.listBlocks()).toHaveLength(0);
    });
    await userEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("offers Try again when the list can't load", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "listBlocks")
      .mockRejectedValue(new ApiError({ status: 403, code: "FORBIDDEN", message: "no" }));
    await renderApp(<BlockedScreen />, { services });
    expect(await screen.findByText(/Couldn't load blocked people/)).toBeOnTheScreen();
  });
});
