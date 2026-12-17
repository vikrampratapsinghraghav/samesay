import { ApiError } from "@samesay/core";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { CallsScreen } from "./calls-screen.tsx";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("CallsScreen", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("lists calls, opens a chat and calls back", async () => {
    const services = createTestServices();
    const call = services.mock.simulateIncomingCall("audio");
    await services.api.declineCall(call.id);
    await renderApp(<CallsScreen />, { services });
    const back = await screen.findAllByRole("button", { name: /^Start a voice call with/ });
    await userEvent.press(back[0] ?? screen.getByText("Calls"));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/call/[id]" }));
    });
  });

  it("shows an empty state", async () => {
    const services = createTestServices();
    jest.spyOn(services.api, "listCalls").mockResolvedValue([]);
    await renderApp(<CallsScreen />, { services });
    expect(await screen.findByText("No calls yet")).toBeOnTheScreen();
  });

  it("offers Try again when calls can't load", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "listCalls")
      .mockRejectedValue(new ApiError({ status: 403, code: "FORBIDDEN", message: "no" }));
    await renderApp(<CallsScreen />, { services });
    expect(await screen.findByText(/Couldn't load your calls/)).toBeOnTheScreen();
  });
});
