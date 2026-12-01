import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppTile, AppTiles } from "./app-tile.tsx";

afterEach(cleanup);

describe("AppTile", () => {
  it("shows its label with a decorative icon", () => {
    render(<AppTile feature="voice" label="Your voice" />);
    const item = screen.getByText("Your voice");
    expect(item.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("lines tiles up in a row", () => {
    render(
      <AppTiles>
        <AppTile feature="chat" label="Chat" />
        <AppTile feature="call" label="Call" />
        <AppTile feature="translate" label="Translate" />
      </AppTiles>,
    );
    expect(screen.getByText("Chat")).toBeDefined();
    expect(screen.getByText("Call")).toBeDefined();
    expect(screen.getByText("Translate")).toBeDefined();
  });
});
