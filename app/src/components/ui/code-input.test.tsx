import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CodeInput } from "./code-input.tsx";

afterEach(cleanup);

function Harness({ start = "" }: { start?: string }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <CodeInput value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

const box = (n: number) => screen.getByRole("textbox", { name: `Digit ${String(n)} of 6` });

describe("CodeInput", () => {
  it("has six labelled boxes", () => {
    render(<Harness />);
    expect(screen.getAllByRole("textbox")).toHaveLength(6);
  });

  it("moves to the next box after a digit", () => {
    render(<Harness />);
    fireEvent.change(box(1), { target: { value: "4" } });
    expect(screen.getByRole("status").textContent).toBe("4");
    expect(document.activeElement).toBe(box(2));
  });

  it("ignores letters", () => {
    render(<Harness />);
    fireEvent.change(box(1), { target: { value: "a" } });
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("fills all six boxes from a paste", () => {
    render(<Harness />);
    fireEvent.paste(box(1), { clipboardData: { getData: () => "Your code: 481 920" } });
    expect(screen.getByRole("status").textContent).toBe("481920");
    expect(box(6)).toHaveProperty("value", "0");
  });

  it("fixes one digit without losing the ones after it", () => {
    render(<Harness start="481920" />);
    fireEvent.change(box(2), { target: { value: "5" } });
    expect(screen.getByRole("status").textContent).toBe("451920");
  });

  it("accepts the same digit typed again and moves on", () => {
    render(<Harness start="4" />);
    fireEvent.change(box(1), { target: { value: "44" } });
    expect(screen.getByRole("status").textContent).toBe("4");
    expect(document.activeElement).toBe(box(2));
  });

  it("goes back a box on backspace", () => {
    render(<Harness start="48" />);
    fireEvent.keyDown(box(3), { key: "Backspace" });
    expect(screen.getByRole("status").textContent).toBe("4");
    expect(document.activeElement).toBe(box(2));
  });
});
