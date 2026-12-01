import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "./field.tsx";
import { PhoneInput } from "./phone-input.tsx";

afterEach(cleanup);

describe("PhoneInput", () => {
  it("is labelled by its field and reports typing", () => {
    const onChange = vi.fn();
    render(
      <Field label="Phone number">
        {(control) => <PhoneInput {...control} country="AE +971" value="" onChange={onChange} />}
      </Field>,
    );
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "501234567" } });
    expect(onChange).toHaveBeenCalledWith("501234567");
  });

  it("opens the country picker from its button", () => {
    const onPickCountry = vi.fn();
    render(
      <PhoneInput country="AE +971" value="" onChange={vi.fn()} onPickCountry={onPickCountry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Country code AE \+971/ }));
    expect(onPickCountry).toHaveBeenCalledOnce();
  });
});
