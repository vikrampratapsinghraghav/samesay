import { useId } from "react";
import { Icon } from "../../design/icon.tsx";
import { COUNTRIES, type Country } from "../../lib/phone.ts";
import type { FieldControlProps } from "./field.tsx";
import styles from "./phone-input.module.css";

type PhoneInputProps = Partial<FieldControlProps> & {
  country: Country;
  onCountryChange: (code: string) => void;
  value: string;
  onChange: (value: string) => void;
};

/**
 * Country picker, divider and number inside one box (SPEC 4.4). The picker is the phone's
 * own list (a native select under the visible "AE +971"), so screen readers know it.
 */
export function PhoneInput({
  country,
  onCountryChange,
  value,
  onChange,
  id,
  ...aria
}: PhoneInputProps) {
  const fallbackId = useId();
  return (
    <div className={styles.box} data-invalid={aria["aria-invalid"] === true}>
      <span className={styles.country}>
        <span aria-hidden="true">
          {country.code} {country.dial}
        </span>
        <Icon name="down" size={16} />
        <select
          className={styles.picker}
          aria-label="Country code"
          value={country.code}
          onChange={(event) => {
            onCountryChange(event.target.value);
          }}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} {c.dial}
            </option>
          ))}
        </select>
      </span>
      <input
        {...aria}
        id={id ?? fallbackId}
        className={styles.number}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        enterKeyHint="send"
        placeholder={country.example}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
