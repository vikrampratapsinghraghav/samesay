import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Alert } from "./alert.tsx";

afterEach(cleanup);

describe("Alert", () => {
  it("announces errors straight away", () => {
    render(<Alert kind="error">That code didn't work. Check the text and try again.</Alert>);
    expect(screen.getByRole("alert").textContent).toBe(
      "That code didn't work. Check the text and try again.",
    );
  });

  it("announces info politely", () => {
    render(<Alert kind="info">Invite link copied.</Alert>);
    expect(screen.getByRole("status").textContent).toBe("Invite link copied.");
  });
});
