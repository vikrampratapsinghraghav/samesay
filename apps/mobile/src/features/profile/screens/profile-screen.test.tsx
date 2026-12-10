import { ApiError } from "@samesay/core";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { ProfileScreen } from "./profile-screen.tsx";

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace, back: mockBack }) }));

describe("ProfileScreen", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockBack.mockClear();
  });

  it("starts empty for a new account and saves name and username", async () => {
    const services = createTestServices({ newAccount: true });
    await renderApp(<ProfileScreen />, { services });
    const name = await screen.findByLabelText("Your name");
    expect(name.props.value).toBe("");
    await userEvent.type(name, "Aziz");
    await userEvent.type(screen.getByLabelText("Username"), "Aziz K!");
    expect(screen.getByLabelText("Username").props.value).toBe("azizk");
    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/setup");
    });
    const me = await services.api.getMe();
    expect([me.name, me.username]).toEqual(["Aziz", "azizk"]);
  });

  it("can't continue without a name and a valid username", async () => {
    await renderApp(<ProfileScreen />, { services: createTestServices({ newAccount: true }) });
    await screen.findByLabelText("Your name");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("says when the username is taken", async () => {
    const services = createTestServices({ newAccount: true });
    jest
      .spyOn(services.api, "setUsername")
      .mockRejectedValueOnce(new ApiError({ status: 409, code: "CONFLICT", message: "taken" }));
    await renderApp(<ProfileScreen />, { services });
    await userEvent.type(await screen.findByLabelText("Your name"), "Aziz");
    await userEvent.type(screen.getByLabelText("Username"), "dad");
    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("That username is taken. Try another.")).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("edits from Settings and goes back", async () => {
    await renderApp(<ProfileScreen mode="edit" />);
    const name = await screen.findByDisplayValue("Vikram");
    await userEvent.clear(name);
    await userEvent.type(name, "Vik");
    await userEvent.press(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(mockBack).toHaveBeenCalled();
    });
    mockBack.mockClear();
    await userEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("shows other failures in a banner", async () => {
    const services = createTestServices({ newAccount: true });
    jest.spyOn(services.api, "updateMe").mockRejectedValueOnce(new Error("offline"));
    await renderApp(<ProfileScreen />, { services });
    await userEvent.type(await screen.findByLabelText("Your name"), "Aziz");
    await userEvent.type(screen.getByLabelText("Username"), "aziz");
    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Couldn't save. Try again.")).toBeOnTheScreen();
  });
});
