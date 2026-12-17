import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./button.module.css";
import { Spinner } from "./spinner.tsx";

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  /** One primary per screen (SPEC 4.1). */
  variant?: "primary" | "secondary" | "quiet";
  /** Full width. */
  block?: boolean;
  icon?: IconName;
  /** Shows a spinner and this verb in -ing ("Sending…"); the button is disabled meanwhile. */
  loading?: string | false;
  className?: string | undefined;
  children: ReactNode;
};

/** Text button: says what happens ("Send code"), never "Submit" or "OK". */
export function Button({
  variant = "primary",
  block = false,
  icon,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const isLoading = typeof loading === "string";
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled === true || isLoading}
      aria-busy={isLoading || undefined}
      className={cx(
        styles.btn,
        styles[variant],
        block && styles.block,
        isLoading && styles.loading,
        className,
      )}
    >
      {isLoading ? <Spinner /> : icon && <Icon name={icon} size={20} />}
      {isLoading ? loading : children}
    </button>
  );
}
