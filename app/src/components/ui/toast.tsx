import { useEffect } from "react";
import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./toast.module.css";

const SHOW_MS = 3000;

type ToastProps = {
  message: string;
  /** Called after 3 seconds so the owner can remove it. */
  onDone?: () => void;
  /** Sits in the page flow instead of floating (demos). */
  inline?: boolean;
};

/** Short confirmation pill at the bottom, gone after 3s (SPEC 4.13). */
export function Toast({ message, onDone, inline = false }: ToastProps) {
  useEffect(() => {
    if (!onDone) return;
    const timer = setTimeout(onDone, SHOW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [onDone]);

  return (
    <div className={cx(styles.toast, inline && styles.inline)} role="status" aria-live="polite">
      <Icon name="check" size={20} />
      {message}
    </div>
  );
}
