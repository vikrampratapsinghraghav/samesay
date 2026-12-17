import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { PhoneScreen } from "./phone-screen.tsx";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("PhoneScreen", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("sends a code to the number with the country code in front", async () => {
    await renderApp(<PhoneScreen />);
    await userEvent.type(screen.getByLabelText("Phone number"), "90 123 45 67");
    await userEvent.press(screen.getByRole("button", { name: "Send code" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/code",
      params: { phone: "+998901234567" },
    });
  });

  it("says what's wrong with a short number and sends nothing", async () => {
    await renderApp(<PhoneScreen />);
    await userEvent.type(screen.getByLabelText("Phone number"), "90 1");
    await userEvent.press(screen.getByRole("button", { name: "Send code" }));
    expect(screen.getByText(/too short/)).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("uses the country picked in the list", async () => {
    await renderApp(<PhoneScreen />);
    await userEvent.press(screen.getByRole("button", { name: "Country: Uzbekistan +998" }));
    await userEvent.press(screen.getByRole("radio", { name: "United Arab Emirates" }));
    await userEvent.type(screen.getByLabelText("Phone number"), "50 000 0001");
    await userEvent.press(screen.getByRole("button", { name: "Send code" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/code",
      params: { phone: "+971500000001" },
    });
  });

  it("shows why sending failed", async () => {
    const { services } = await renderApp(<PhoneScreen />);
    jest.spyOn(services.auth, "sendCode").mockRejectedValueOnce(new Error("network down"));
    await userEvent.type(screen.getByLabelText("Phone number"), "90 123 45 67");
    await userEvent.press(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText("Couldn't send the code. Try again.")).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
