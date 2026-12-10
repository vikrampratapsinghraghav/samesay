import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, networkError } from "../api/errors.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { SettingsScreen } from "./settings-screen.tsx";

afterEach(cleanup);

describe("SettingsScreen", () => {
  it("shows the profile, tiles and switches, with Settings as the open tab", () => {
    renderWithServices(<SettingsScreen state="default" />);
    expect(screen.getByRole("button", { name: /Vikram/ })).toBeDefined();
    expect(screen.getByRole("switch", { name: "Show captions" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("asks before signing out", () => {
    renderWithServices(<SettingsScreen state="default" />);
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("dialog", { name: "Sign out?" })).toBeDefined();
  });

  it("shows loading, saving and error states", () => {
    renderWithServices(<SettingsScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading settings" })).toBeDefined();
    cleanup();
    renderWithServices(<SettingsScreen state="saving" />);
    expect(screen.getByRole("status").textContent).toBe("Saved");
    cleanup();
    renderWithServices(<SettingsScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't save");
  });

  it("shows your profile from the API", async () => {
    renderWithServices(<SettingsScreen />);
    expect(await screen.findByText("@vikram · +971501234567")).toBeDefined();
  });

  it("asks before deleting the account, then deletes it and signs out", async () => {
    const services = mockServices();
    const remove = vi.spyOn(services.api, "deleteAccount");
    const signOut = vi.spyOn(services.auth, "signOut");
    renderWithServices(<SettingsScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: "Delete account" }));
    expect(screen.getByRole("dialog", { name: "Delete your account?" })).toBeDefined();
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledOnce();
    });
    expect(remove).toHaveBeenCalledOnce();
  });

  it("keeps you signed in and says why when deleting fails", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "deleteAccount").mockRejectedValue(
      new ApiError({ status: 503, code: "SERVICE_UNAVAILABLE", message: "Try again in a minute" }),
    );
    const signOut = vi.spyOn(services.auth, "signOut");
    renderWithServices(<SettingsScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: "Delete account" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Try again in a minute");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("hides My voice when voice cloning is switched off", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "getFeatures").mockResolvedValue({
      calls: true,
      translation: true,
      voiceCloning: false,
    });
    renderWithServices(<SettingsScreen />, { services });
    await screen.findByText("@vikram · +971501234567");
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /My voice/ })).toBeNull();
    });
  });

  it("shows your voice's status from the API", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "getVoice").mockResolvedValue({
      status: "processing",
      createdAt: new Date().toISOString(),
    });
    renderWithServices(<SettingsScreen />, { services });
    expect(await screen.findByText("Being made…")).toBeDefined();
  });

  it("never shows the sample profile when yours can't be loaded", async () => {
    const services = mockServices();
    services.api.getMe = () => Promise.reject(networkError());
    renderWithServices(<SettingsScreen />, { services });
    expect(await screen.findByRole("alert", {}, { timeout: 5000 })).toBeDefined();
    expect(screen.queryByText("Vikram")).toBeNull();
    expect(screen.queryByText("+971 50 123 4567")).toBeNull();
  });
});
