import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { DeleteAccountSheet } from "./delete-account-sheet.tsx";

describe("DeleteAccountSheet", () => {
  it("deletes the account, then signs out", async () => {
    const services = createTestServices();
    const remove = jest.spyOn(services.api, "deleteAccount");
    await renderApp(<DeleteAccountSheet visible onClose={jest.fn()} />, { services });
    await userEvent.press(screen.getByRole("button", { name: "Delete account" }));
    await waitFor(() => {
      expect(services.auth.userId()).toBeNull();
    });
    expect(remove).toHaveBeenCalled();
  });

  it("stays signed in and says so when it fails", async () => {
    const services = createTestServices();
    jest.spyOn(services.api, "deleteAccount").mockRejectedValue(new Error("offline"));
    const onClose = jest.fn();
    await renderApp(<DeleteAccountSheet visible onClose={onClose} />, { services });
    await userEvent.press(screen.getByRole("button", { name: "Delete account" }));
    expect(await screen.findByText(/Couldn't delete your account/)).toBeOnTheScreen();
    expect(services.auth.userId()).not.toBeNull();
    await userEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});
