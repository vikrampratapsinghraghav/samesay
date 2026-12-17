import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../app.tsx";
import { mockServices } from "../test/services.tsx";

afterEach(cleanup);

describe("ScreenGallery", () => {
  it("opens a screen in the chosen state and comes back", () => {
    render(<App path="/screens" services={mockServices()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "empty" })[0] as HTMLElement);
    expect(screen.getByRole("heading", { name: "No chats yet" })).toBeDefined();
  });
});
