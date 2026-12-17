import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button } from "./button.tsx";
import { EmptyState } from "./empty-state.tsx";

afterEach(cleanup);

describe("EmptyState", () => {
  it("says what is missing and offers one way to fix it", () => {
    render(
      <EmptyState
        icon="chat"
        title="No chats yet"
        text="Invite someone in your family."
        action={<Button icon="person-plus">Invite someone</Button>}
      />,
    );
    expect(screen.getByRole("heading", { name: "No chats yet" })).toBeDefined();
    expect(screen.getByText("Invite someone in your family.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Invite someone" })).toBeDefined();
  });
});
