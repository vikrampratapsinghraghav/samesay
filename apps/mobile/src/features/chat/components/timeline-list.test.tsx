import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import type { TimelineRow } from "../model/timeline-rows.ts";
import { TimelineList } from "./timeline-list.tsx";

const message = {
  id: "m1",
  conversationId: "c1",
  senderId: "me",
  clientId: "m1",
  body: "Hi",
  lang: "en",
  translation: null,
  translationLang: null,
  translationStatus: "pending" as const,
  createdAt: "2026-12-10T10:00:00.000Z",
};
const unsent = { ...message, local: "unsent" as const };

const rows: TimelineRow[] = [
  {
    kind: "message",
    key: "m:m1",
    message: unsent,
    bubble: { side: "mine", text: "Hi", status: "failed", time: "10:00" },
    retry: "resend",
  },
  {
    kind: "message",
    key: "m:m2",
    message: { ...message, id: "m2", clientId: "m2" },
    bubble: { side: "theirs", text: "Hello", time: "10:01" },
    retry: null,
  },
  { kind: "day", key: "d:1", label: "Today" },
];

describe("TimelineList", () => {
  it("draws messages and chips and retries a failed one", async () => {
    const onRetry = jest.fn();
    await renderApp(<TimelineList rows={rows} label="Messages with Dad" onRetry={onRetry} />);
    expect(screen.getByText("Today")).toBeOnTheScreen();
    expect(screen.getByText("Hello")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Not sent. Try again" }));
    expect(onRetry).toHaveBeenCalledWith(rows[0]);
  });
});
