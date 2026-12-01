import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatList, ChatRow } from "./chat-row.tsx";

afterEach(cleanup);

describe("ChatRow", () => {
  it("is one button that opens the chat", () => {
    const onClick = vi.fn();
    render(
      <ChatList label="Chats">
        <ChatRow
          name="Mexriniso"
          online
          last={{ kind: "text", text: "Shall we talk this evening?" }}
          time="09:25"
          unread={2}
          onClick={onClick}
        />
      </ChatList>,
    );
    const row = screen.getByRole("button", { name: /Mexriniso/ });
    expect(row.textContent).toContain("Shall we talk this evening?");
    expect(row.textContent).toContain("2 unread");
    expect(row.textContent).toContain("online");
    fireEvent.click(row);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("puts rows in a named list", () => {
    render(
      <ChatList label="Chats">
        <ChatRow name="Dad" last={{ kind: "photo" }} time="08:10" />
        <ChatRow name="James" last={{ kind: "failed" }} time="Mon" />
      </ChatList>,
    );
    const list = screen.getByRole("list", { name: "Chats" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows no badge when everything is read", () => {
    render(<ChatRow name="Dad" last={{ kind: "text", text: "Hi" }} time="Sun" />);
    expect(screen.getByRole("button").textContent).not.toContain("unread");
  });

  it("starts your own last message with You:", () => {
    render(
      <ChatRow
        name="Oydin opa"
        last={{ kind: "text", text: "Thanks!", own: true }}
        time="Yesterday"
      />,
    );
    expect(screen.getByRole("button").textContent).toContain("You: Thanks!");
  });

  it("describes voice and photo messages in words", () => {
    render(
      <>
        <ChatRow name="Dad" last={{ kind: "voice", duration: "0:16" }} time="08:10" />
        <ChatRow name="Mexriniso" last={{ kind: "photo", own: true }} time="09:25" />
      </>,
    );
    expect(screen.getByRole("button", { name: /Dad/ }).textContent).toContain(
      "Voice message, 0:16",
    );
    expect(screen.getByRole("button", { name: /Mexriniso/ }).textContent).toContain("You: Photo");
  });

  it("says Not sent with a warning icon when the last message failed", () => {
    render(<ChatRow name="James" last={{ kind: "failed" }} time="Mon" />);
    const row = screen.getByRole("button", { name: /James/ });
    expect(row.textContent).toContain("Not sent");
    expect(row.querySelectorAll("svg[aria-hidden='true']").length).toBeGreaterThan(0);
  });
});
