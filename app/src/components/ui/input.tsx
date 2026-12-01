import type { InputHTMLAttributes } from "react";
import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./input.module.css";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  /** search: grey fill, no border, magnifying glass. */
  variant?: "boxed" | "search";
  className?: string | undefined;
};

/** 54px boxed input with 17px text (SPEC 4.4). Use inside a Field for its label. */
export function Input({ variant = "boxed", className, type, ...rest }: InputProps) {
  if (variant === "search") {
    return (
      <div className={cx(styles.searchWrap, className)}>
        <Icon name="search" size={20} className={styles.searchIcon} />
        <input {...rest} type={type ?? "search"} className={cx(styles.input, styles.search)} />
      </div>
    );
  }
  return <input {...rest} type={type ?? "text"} className={cx(styles.input, className)} />;
}
