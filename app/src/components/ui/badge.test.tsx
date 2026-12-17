import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Badge } from "./badge.tsx";

afterEach(cleanup);

describe("Badge", () => {
  it("shows the count and says it is unread", () => {
    const { container } = render(<Badge count={2} />);
    expect(container.textContent).toBe("2 unread");
  });

  it("caps at 99+", () => {
    const { container } = render(<Badge count={250} />);
    expect(container.textContent).toBe("99+ unread");
  });

  it("shows nothing at zero", () => {
    const { container } = render(<Badge count={0} />);
    expect(container.innerHTML).toBe("");
  });
});
