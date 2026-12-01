import { cx } from "../../lib/cx.ts";
import styles from "./switch.module.css";

type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Spoken name when no visible label is linked with aria-labelledby. */
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  /** Smaller switch for the language bar. */
  size?: "md" | "sm";
  className?: string | undefined;
};

/** On/off switch (SPEC 4.14). Always next to a visible label. */
export function Switch({
  checked,
  onChange,
  label,
  labelledBy,
  disabled,
  size = "md",
  className,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      className={cx(styles.switch, styles[size], className)}
      onClick={() => {
        onChange(!checked);
      }}
    />
  );
}
