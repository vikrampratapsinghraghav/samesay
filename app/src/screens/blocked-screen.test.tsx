import type { PublicPerson } from "@samesay/contracts";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { PEOPLE } from "../api/mock-data.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { BlockedScreen } from "./blocked-screen.tsx";

afterEach(cleanup);

const DAD = PEOPLE[1] as PublicPerson;

describe("BlockedScreen", () => {
  it("lists the people you blocked and unblocks them", async () => {
    const services = mockServices();
    await services.api.block(DAD.id);
    renderWithServices(<BlockedScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: "Unblock Dad" }));
    expect(await screen.findByText("No one is blocked")).toBeDefined();
    expect(await services.api.listBlocks()).toEqual([]);
  });

  it("says when no one is blocked", async () => {
    renderWithServices(<BlockedScreen />);
    expect(await screen.findByText("No one is blocked")).toBeDefined();
  });

  it("says so when the list can't load", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "listBlocks").mockRejectedValue(
      new ApiError({ status: 429, code: "RATE_LIMITED", message: "Slow down" }),
    );
    renderWithServices(<BlockedScreen />, { services });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Couldn't load");
    });
  });

  it("shows fixed looks for the gallery", () => {
    renderWithServices(<BlockedScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading blocked people" })).toBeDefined();
    cleanup();
    renderWithServices(<BlockedScreen state="empty" />);
    expect(screen.getByText("No one is blocked")).toBeDefined();
    cleanup();
    renderWithServices(<BlockedScreen state="error" />);
    expect(screen.getByRole("alert")).toBeDefined();
    cleanup();
    renderWithServices(<BlockedScreen state="default" />);
    expect(screen.getByRole("button", { name: "Unblock Dad" })).toBeDefined();
  });
});
