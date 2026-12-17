import styles from "./date-chip.module.css";

/** Centred day label in a chat: "Today", "Yesterday", "12 Nov" (SPEC 4.10). */
export function DateChip({ children }: { children: string }) {
  return <span className={styles.chip}>{children}</span>;
}
