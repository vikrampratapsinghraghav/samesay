import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./icon-button.module.css";

type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "className" | "children" | "aria-label"
> & {
  icon: IconName;
  /** Spoken name, required: the button has no visible text. */
  label: string;
  /** soft: grey circle (default). plain: no fill (chat header). accent: call-back buttons. */
  tone?: "soft" | "plain" | "accent";
  className?: string | undefined;
};

/** 44px round button with one icon (SPEC 4.2). */
export function IconButton({
  icon,
  label,
  tone = "soft",
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={cx(styles.btn, styles[tone], className)}
    >
      <Icon name={icon} size={22} />
    </button>
  );
}
