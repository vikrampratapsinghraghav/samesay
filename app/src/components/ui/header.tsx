import type { ReactNode } from "react";
import styles from "./header.module.css";

type HeaderProps = {
  /** Screen title, centred. Leave empty on form screens that show their own heading. */
  title?: string;
  /** Left action, usually an IconButton (Back, Search, Close). */
  start?: ReactNode;
  /** Right action(s). */
  end?: ReactNode;
};

/** List-screen header: left action, centred title, right action (SPEC 4.5). */
export function Header({ title, start, end }: HeaderProps) {
  return (
    <header className={styles.top}>
      <div className={styles.side}>{start}</div>
      {title ? <h1 className={styles.title}>{title}</h1> : <span />}
      <div className={styles.end}>{end}</div>
    </header>
  );
}
