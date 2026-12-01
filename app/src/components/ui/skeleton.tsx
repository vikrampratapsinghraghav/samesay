import styles from "./skeleton.module.css";

/** A grey bar in the place of text that is still loading (SPEC 4.18). */
export function SkeletonBar({ width = "100%" }: { width?: string }) {
  return <span className={styles.bar} style={{ width }} />;
}

/** A loading list row: avatar circle and two bars. */
export function SkeletonRow() {
  return (
    <div className={styles.row}>
      <span className={styles.circle} />
      <div className={styles.lines}>
        <SkeletonBar width="40%" />
        <SkeletonBar width="70%" />
      </div>
    </div>
  );
}

/** Loading list: rows in the layout's place, announced once. Never a blank screen. */
export function SkeletonList({ rows = 6, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className={styles.list}>
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </div>
  );
}
