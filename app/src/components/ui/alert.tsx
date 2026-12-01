import type { ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./alert.module.css";

type AlertKind = "error" | "info" | "warn";

const ICON: Record<AlertKind, IconName> = { error: "warning", info: "info", warn: "offline" };

type AlertProps = {
  kind: AlertKind;
  /** What happened and what to do. */
  children: ReactNode;
  className?: string | undefined;
};

/** Inline message box. Errors are dark red text on a pale wash, never a red fill (SPEC 4.13). */
export function Alert({ kind, children, className }: AlertProps) {
  return (
    <div
      className={cx(styles.alert, styles[kind], className)}
      role={kind === "error" ? "alert" : "status"}
    >
      <Icon name={ICON[kind]} size={20} className={styles.icon} />
      <p>{children}</p>
    </div>
  );
}
