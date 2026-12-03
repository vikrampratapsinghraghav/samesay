import type { PublicPerson } from "@samesay/contracts";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { PEOPLE } from "../api/mock-data.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { ChatSafety } from "./safety-sheets.tsx";

afterEach(cleanup);

const DAD = PEOPLE[1] as PublicPerson;

function setup() {
  const services = mockServices();
  const onBlocked = vi.fn();
  const onClose = vi.fn();
  const block = vi.spyOn(services.api, "block");
  const report = vi.spyOn(services.api, "report");
  renderWithServices(<ChatSafety person={DAD} onBlocked={onBlocked} onClose={onClose} />, {
    services,
  });
  return { services, onBlocked, onClose, block, report };
}

describe("ChatSafety", () => {
  it("offers to block or report the person", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Dad" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Block Dad" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Report Dad" })).toBeDefined();
  });

  it("asks before blocking, then blocks", async () => {
    const { block, onBlocked } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Block Dad" }));
    expect(screen.getByRole("dialog", { name: "Block Dad?" })).toBeDefined();
    expect(block).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    await waitFor(() => {
      expect(onBlocked).toHaveBeenCalledOnce();
    });
    expect(block).toHaveBeenCalledWith(DAD.id);
  });

  it("says so when blocking fails, and stays open", async () => {
    const { services, onBlocked } = setup();
    vi.spyOn(services.api, "block").mockRejectedValue(
      new ApiError({ status: 503, code: "SERVICE_UNAVAILABLE", message: "Try again later" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Block Dad" }));
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Try again later");
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it("needs a reason before sending a report", async () => {
    const { report } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Report Dad" }));
    expect(screen.getByRole("dialog", { name: "Report Dad" })).toBeDefined();
    const send = screen.getByRole("button", { name: "Send report" });
    expect(send.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Spam" }));
    fireEvent.change(screen.getByLabelText("Anything else? (optional)"), {
      target: { value: "Sends links all day" },
    });
    fireEvent.click(send);
    expect(await screen.findByRole("dialog", { name: "Thanks for telling us" })).toBeDefined();
    expect(report).toHaveBeenCalledWith({
      userId: DAD.id,
      reason: "spam",
      note: "Sends links all day",
    });
  });

  it("leaves out an empty note", async () => {
    const { report } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Report Dad" }));
    fireEvent.click(screen.getByRole("radio", { name: "Pretending to be someone" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await screen.findByRole("dialog", { name: "Thanks for telling us" });
    expect(report).toHaveBeenCalledWith({ userId: DAD.id, reason: "impersonation" });
  });

  it("offers to block after reporting", async () => {
    const { block, onBlocked } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Report Dad" }));
    fireEvent.click(screen.getByRole("radio", { name: "Abuse or threats" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await screen.findByRole("dialog", { name: "Thanks for telling us" });
    fireEvent.click(screen.getByRole("button", { name: "Block Dad" }));
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    await waitFor(() => {
      expect(onBlocked).toHaveBeenCalledOnce();
    });
    expect(block).toHaveBeenCalledWith(DAD.id);
  });
});
