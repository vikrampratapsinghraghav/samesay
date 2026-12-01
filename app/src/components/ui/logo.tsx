import { cx } from "../../lib/cx.ts";
import styles from "./logo.module.css";

/** Samesay logo: two overlapping speech bubbles and the lowercase wordmark. */
export function Logo({ className }: { className?: string | undefined }) {
  return (
    <span role="img" aria-label="Samesay" className={cx(styles.logo, className)}>
      <svg
        width="30"
        height="26"
        viewBox="0 0 30 26"
        aria-hidden="true"
        focusable="false"
        className={styles.mark}
      >
        <path
          className={styles.ink}
          d="M4 2h13a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9l-5 4v-4a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z"
        />
        <path
          className={styles.accent}
          d="M13 9h13a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4v3l-5-3h-8a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z"
        />
      </svg>
      <span aria-hidden="true">samesay</span>
    </span>
  );
}
