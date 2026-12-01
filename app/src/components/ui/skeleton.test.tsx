import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SkeletonList } from "./skeleton.tsx";

afterEach(cleanup);

describe("SkeletonList", () => {
  it("draws the rows and announces loading once", () => {
    const { container } = render(<SkeletonList rows={4} label="Loading chats" />);
    expect(screen.getByRole("status", { name: "Loading chats" })).toBeDefined();
    expect(container.querySelectorAll("[role=status] > div")).toHaveLength(4);
  });
});
