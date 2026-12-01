import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "./field.tsx";
import { SelectButton } from "./select-button.tsx";

afterEach(cleanup);

describe("SelectButton", () => {
  it("is labelled by its field, shows the choice and opens the picker", () => {
    const onPick = vi.fn();
    render(
      <Field label="I speak">
        {(control) => <SelectButton {...control} value="English" icon="globe" onPick={onPick} />}
      </Field>,
    );
    const button = screen.getByRole("button", { name: "I speak" });
    expect(button.textContent).toBe("English");
    fireEvent.click(button);
    expect(onPick).toHaveBeenCalledOnce();
  });
});
