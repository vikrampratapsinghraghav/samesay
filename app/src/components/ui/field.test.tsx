import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Field } from "./field.tsx";
import { Input } from "./input.tsx";

afterEach(cleanup);

describe("Field", () => {
  it("links the label and help text to the control", () => {
    render(
      <Field label="Your name" hint="We'll show this to your family.">
        {(control) => <Input {...control} />}
      </Field>,
    );
    const input = screen.getByRole("textbox", { name: "Your name" });
    expect(input.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("We'll show this to your family.").id).toBe(
      input.getAttribute("aria-describedby"),
    );
  });

  it("shows the error as an alert and marks the control invalid", () => {
    render(
      <Field label="Phone number" hint="Help" error="That number looks too short.">
        {(control) => <Input {...control} />}
      </Field>,
    );
    expect(screen.getByRole("alert").textContent).toBe("That number looks too short.");
    expect(screen.queryByText("Help")).toBeNull();
    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("true");
  });
});
