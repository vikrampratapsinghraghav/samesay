import { cx } from "../../lib/cx.ts";
import styles from "./spinner.module.css";

/** Inline spinner for buttons (SPEC 4.18). Lists use Skeleton instead. */
export function Spinner({ className }: { className?: string | undefined }) {
  return <span className={cx(styles.spinner, className)} aria-hidden="true" />;
}
