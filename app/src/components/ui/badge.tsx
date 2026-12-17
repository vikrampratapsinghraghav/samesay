import styles from "./badge.module.css";

const MAX = 99;

/** Unread count pill (SPEC 4.8). Shows "99+" above 99, nothing at 0. */
export function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  const text = count > MAX ? `${String(MAX)}+` : String(count);
  return (
    <span className={styles.badge}>
      {text}
      <span className="visually-hidden"> unread</span>
    </span>
  );
}
