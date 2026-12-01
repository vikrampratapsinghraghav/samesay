import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DateChip } from "./date-chip.tsx";

afterEach(cleanup);

describe("DateChip", () => {
  it("shows the day", () => {
    render(<DateChip>Today</DateChip>);
    expect(screen.getByText("Today")).toBeDefined();
  });
});
