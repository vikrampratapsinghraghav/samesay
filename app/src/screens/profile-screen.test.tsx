import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNav } from "../lib/nav.tsx";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { ProfileScreen } from "./profile-screen.tsx";

afterEach(cleanup);

function Where() {
  return <output aria-label="screen">{useNav().route.screen}</output>;
}

function renderLive(services = mockServices()) {
  renderWithServices(
    <>
      <ProfileScreen />
      <Where />
    </>,
    { route: { screen: "profile" }, services },
  );
  return services;
}

const nameBox = () => screen.getByRole("textbox", { name: "Your name" });
const usernameBox = () => screen.getByRole("textbox", { name: "Username" });
const continueButton = () => screen.getByRole("button", { name: "Continue" });

describe("ProfileScreen", () => {
  it("is step 1 of 2 and asks for a name and a username", () => {
    renderWithServices(<ProfileScreen state="default" />);
    expect(screen.getByText("1 of 2")).toBeDefined();
    expect(nameBox()).toBeDefined();
    expect(usernameBox()).toBeDefined();
  });

  it("says when a username is taken", () => {
    renderWithServices(<ProfileScreen state="taken" />);
    expect(screen.getByRole("alert").textContent).toContain("taken");
  });

  it("starts empty for a new account (Guest and the placeholder username)", async () => {
    const services = mockServices();
    await services.api.updateMe({ name: "Guest" });
    await services.api.setUsername("u9b69799233c14a8d90f72e50a12e0");
    renderLive(services);
    await waitFor(() => {
      expect(continueButton().hasAttribute("disabled")).toBe(true);
    });
    expect((nameBox() as HTMLInputElement).value).toBe("");
    expect((usernameBox() as HTMLInputElement).value).toBe("");
  });

  it("keeps only what a username can hold, in lowercase", async () => {
    renderLive();
    await screen.findByDisplayValue("vikram");
    fireEvent.change(usernameBox(), { target: { value: "Aziz Bek!" } });
    expect((usernameBox() as HTMLInputElement).value).toBe("azizbek");
  });

  it("saves the name and username, then goes to step 2", async () => {
    const services = renderLive();
    await screen.findByDisplayValue("vikram");
    fireEvent.change(nameBox(), { target: { value: "Aziz" } });
    fireEvent.change(usernameBox(), { target: { value: "aziz_t" } });
    fireEvent.click(continueButton());
    await waitFor(() => {
      expect(screen.getByRole("status", { name: "screen" }).textContent).toBe("setup");
    });
    const me = await services.api.getMe();
    expect(me).toMatchObject({ name: "Aziz", username: "aziz_t" });
  });

  it("stays and explains when the username is taken", async () => {
    renderLive();
    await screen.findByDisplayValue("vikram");
    fireEvent.change(usernameBox(), { target: { value: "dad" } });
    fireEvent.click(continueButton());
    expect((await screen.findByRole("alert")).textContent).toContain("taken");
    expect(screen.getByRole("status", { name: "screen" }).textContent).toBe("profile");
  });

  it("from Settings, saves and goes back instead of to step 2", async () => {
    const { services } = renderWithServices(
      <>
        <ProfileScreen />
        <Where />
      </>,
      { route: { screen: "profile", params: { from: "settings" } } },
    );
    await screen.findByDisplayValue("vikram");
    expect(screen.queryByText("1 of 2")).toBeNull();
    fireEvent.change(nameBox(), { target: { value: "Vikram S" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(async () => {
      expect((await services.api.getMe()).name).toBe("Vikram S");
    });
    expect(screen.getByRole("status", { name: "screen" }).textContent).not.toBe("setup");
  });

  it("has no Back after sign-in, since the code screen is behind you", () => {
    renderWithServices(<ProfileScreen state="default" />, { route: { screen: "profile" } });
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("shows a username that can't change yet as read-only, with the date", async () => {
    const services = mockServices();
    const me = await services.api.getMe();
    vi.spyOn(services.api, "getMe").mockResolvedValue({
      ...me,
      usernameChangeableAt: "2027-01-05T00:00:00.000Z",
    });
    renderWithServices(<ProfileScreen />, {
      route: { screen: "profile", params: { from: "settings" } },
      services,
    });
    await screen.findByDisplayValue("vikram");
    expect(usernameBox().hasAttribute("readonly")).toBe(true);
    expect(screen.getByText(/You can change it again on/)).toBeDefined();
  });
});
