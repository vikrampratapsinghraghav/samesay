import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OfflineBar } from "./offline-bar.tsx";

afterEach(cleanup);

describe("OfflineBar", () => {
  it("says what happened and what to expect, politely", () => {
    render(<OfflineBar />);
    const bar = screen.getByRole("status");
    expect(bar.getAttribute("aria-live")).toBe("polite");
    expect(bar.textContent).toBe("No internet. Messages will send when you're back online.");
  });

  it("can say it is reconnecting", () => {
    render(<OfflineBar message="Reconnecting…" />);
    expect(screen.getByRole("status").textContent).toBe("Reconnecting…");
  });
});
