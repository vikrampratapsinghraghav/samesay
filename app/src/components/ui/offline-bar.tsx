import { Icon } from "../../design/icon.tsx";
import styles from "./offline-bar.module.css";

type OfflineBarProps = {
  /** Defaults to the no-internet message. */
  message?: string;
};

/** Full-width warning under the header when offline or reconnecting (SPEC 4.13). */
export function OfflineBar({
  message = "No internet. Messages will send when you're back online.",
}: OfflineBarProps) {
  return (
    <div className={styles.bar} role="status" aria-live="polite">
      <Icon name="offline" size={20} />
      <p>{message}</p>
    </div>
  );
}
