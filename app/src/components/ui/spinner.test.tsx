import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Spinner } from "./spinner.tsx";

afterEach(cleanup);

describe("Spinner", () => {
  it("is hidden from screen readers (the button text says what is happening)", () => {
    const { container } = render(<Spinner />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });
});
