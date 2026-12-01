import { useId } from "react";
import { Icon } from "../../design/icon.tsx";
import type { FieldControlProps } from "./field.tsx";
import styles from "./phone-input.module.css";

type PhoneInputProps = Partial<FieldControlProps> & {
  /** Country shown on the button, e.g. "AE +971". */
  country: string;
  value: string;
  onChange: (value: string) => void;
  onPickCountry?: () => void;
  placeholder?: string;
};

/** Country button, divider and number inside one box (SPEC 4.4). */
export function PhoneInput({
  country,
  value,
  onChange,
  onPickCountry,
  placeholder = "50 123 4567",
  id,
  ...aria
}: PhoneInputProps) {
  const fallbackId = useId();
  return (
    <div className={styles.box} data-invalid={aria["aria-invalid"] === true}>
      <button
        type="button"
        className={styles.country}
        aria-label={`Country code ${country}. Change`}
        onClick={onPickCountry}
      >
        {country}
        <Icon name="down" size={16} />
      </button>
      <input
        {...aria}
        id={id ?? fallbackId}
        className={styles.number}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
