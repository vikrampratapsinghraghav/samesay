import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../app.tsx";
import { mockServices } from "../test/services.tsx";
import { render } from "@testing-library/react";

afterEach(cleanup);

describe("LiveChat safety", () => {
  it("blocks from the chat header, leaves the chat and drops it from the list", async () => {
    const services = mockServices();
    render(<App path="/screens/chats" services={services} />);
    fireEvent.click(await screen.findByRole("button", { name: /Dad/ }));
    fireEvent.click(await screen.findByRole("button", { name: "More options" }));
    fireEvent.click(screen.getByRole("button", { name: "Block Dad" }));
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    expect(await screen.findByRole("heading", { name: "Chats" })).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Dad/ })).toBeNull();
    });
    expect((await services.api.listBlocks()).map((p) => p.name)).toEqual(["Dad"]);
  });

  it("unblocks from Settings → Blocked people", async () => {
    const services = mockServices();
    const dad = (await services.api.listConversations()).find((c) => c.other.name === "Dad");
    if (!dad) throw new Error("seed has Dad");
    await services.api.block(dad.other.id);
    render(<App path="/screens/settings" services={services} />);
    fireEvent.click(await screen.findByRole("button", { name: "Blocked people" }));
    fireEvent.click(await screen.findByRole("button", { name: "Unblock Dad" }));
    expect(await screen.findByText("No one is blocked")).toBeDefined();
  });
});
