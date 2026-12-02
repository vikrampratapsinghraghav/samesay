import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NavProvider, useNav } from "./nav.tsx";

afterEach(cleanup);

function Probe() {
  const { route, go, back } = useNav();
  return (
    <>
      <output>{`${route.screen}/${route.state ?? ""}`}</output>
      <button
        type="button"
        onClick={() => {
          go({ screen: "chat" });
        }}
      >
        open
      </button>
      <button
        type="button"
        onClick={() => {
          go({ screen: "calls" }, { replace: true });
        }}
      >
        tab
      </button>
      <button type="button" onClick={back}>
        back
      </button>
    </>
  );
}

const shown = () => screen.getByRole("status").textContent;
const tap = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

describe("NavProvider", () => {
  it("opens screens, replaces for tabs and goes back", () => {
    render(
      <NavProvider initial={{ screen: "chats", state: "default" }}>
        <Probe />
      </NavProvider>,
    );
    expect(shown()).toBe("chats/default");
    tap("open");
    expect(shown()).toBe("chat/");
    tap("tab");
    expect(shown()).toBe("calls/");
    tap("back");
    expect(shown()).toBe("chats/default");
    tap("back");
    expect(shown()).toBe("chats/default");
  });
});
