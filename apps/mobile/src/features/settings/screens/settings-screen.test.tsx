import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { SettingsScreen } from "./settings-screen.tsx";

const mockPush = jest.fn<undefined, [string]>();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: (path: string) => {
      mockPush(path);
    },
  }),
}));

beforeEach(() => {
  mockPush.mockClear();
});

describe("SettingsScreen", () => {
  it("shows who you are, your language and voice, and signs out", async () => {
    const { services } = await renderApp(<SettingsScreen />);
    expect(await screen.findByText("Vikram")).toBeOnTheScreen();
    expect(screen.getByText("@vikram")).toBeOnTheScreen();
    expect(await screen.findByText(/^English · /)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(services.auth.userId()).toBeNull();
  });

  it.each([
    ["Vikram", "/edit-profile"],
    ["Language and voice", "/language-voice"],
    ["Blocked people", "/blocked"],
    ["Privacy and your data", "/privacy"],
  ])("opens %s", async (row, path) => {
    await renderApp(<SettingsScreen />);
    await userEvent.press(await screen.findByText(row));
    expect(mockPush).toHaveBeenCalledWith(path);
  });

  it("asks before deleting the account", async () => {
    await renderApp(<SettingsScreen />);
    await userEvent.press(await screen.findByText("Delete account"));
    expect(await screen.findByText("Delete your account?")).toBeOnTheScreen();
  });
});
