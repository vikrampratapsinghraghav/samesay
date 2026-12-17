import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Header } from "./header.tsx";
import { IconButton } from "./icon-button.tsx";

afterEach(cleanup);

describe("Header", () => {
  it("shows the title as the screen heading with its actions", () => {
    render(
      <Header
        title="Chats"
        start={<IconButton icon="search" label="Search" />}
        end={<IconButton icon="compose" label="New chat" />}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Chats" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Search" })).toBeDefined();
    expect(screen.getByRole("button", { name: "New chat" })).toBeDefined();
  });

  it("can have no title", () => {
    render(<Header start={<IconButton icon="back" label="Back" />} />);
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
