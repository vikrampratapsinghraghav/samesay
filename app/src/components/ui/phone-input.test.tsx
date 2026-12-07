import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { countryByCode } from "../../lib/phone.ts";
import { Field } from "./field.tsx";
import { PhoneInput } from "./phone-input.tsx";

afterEach(cleanup);

const AE = countryByCode("AE");

describe("PhoneInput", () => {
  it("is labelled by its field and reports typing", () => {
    const onChange = vi.fn();
    render(
      <Field label="Phone number">
        {(control) => (
          <PhoneInput
            {...control}
            country={AE}
            onCountryChange={vi.fn()}
            value=""
            onChange={onChange}
          />
        )}
      </Field>,
    );
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "501234567" } });
    expect(onChange).toHaveBeenCalledWith("501234567");
  });

  it("starts empty, with the country's sample number only as a hint", () => {
    render(<PhoneInput country={AE} onCountryChange={vi.fn()} value="" onChange={vi.fn()} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveProperty("value", "");
    expect(input.getAttribute("placeholder")).toBe("50 123 4567");
  });

  it("lets you choose the country", () => {
    const onCountryChange = vi.fn();
    render(
      <PhoneInput country={AE} onCountryChange={onCountryChange} value="" onChange={vi.fn()} />,
    );
    const picker = screen.getByRole("combobox", { name: "Country code" });
    expect(picker).toHaveProperty("value", "AE");
    fireEvent.change(picker, { target: { value: "UZ" } });
    expect(onCountryChange).toHaveBeenCalledWith("UZ");
  });

  it("shows the chosen country's code on the button", () => {
    render(<PhoneInput country={AE} onCountryChange={vi.fn()} value="" onChange={vi.fn()} />);
    expect(screen.getByText("AE +971")).toBeDefined();
  });
});
