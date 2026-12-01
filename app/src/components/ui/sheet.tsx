import { useEffect, useId, useRef, type ReactNode } from "react";
import { cx } from "../../lib/cx.ts";
import styles from "./sheet.module.css";

/** Dim layer behind a sheet; tapping it closes the sheet. */
export function Scrim({
  onClick,
  contained = false,
}: {
  onClick?: () => void;
  contained?: boolean;
}) {
  return (
    <div
      className={cx(styles.scrim, contained && styles.contained)}
      onClick={onClick}
      aria-hidden="true"
    />
  );
}

type SheetProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Positioned inside the nearest positioned parent instead of the window (demos). */
  contained?: boolean;
};

/** Bottom sheet with a grab handle and title (SPEC 4.16). Escape or the scrim closes it. */
export function Sheet({ title, onClose, children, contained = false }: SheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contained) panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose, contained]);

  return (
    <>
      <Scrim onClick={onClose} contained={contained} />
      <div
        ref={panel}
        role="dialog"
        aria-modal={!contained || undefined}
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(styles.sheet, contained && styles.contained)}
      >
        <i className={styles.grab} aria-hidden="true" />
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {children}
      </div>
    </>
  );
}
