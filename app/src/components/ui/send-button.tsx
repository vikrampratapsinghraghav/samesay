import { Icon } from "../../design/icon.tsx";
import styles from "./send-button.module.css";

type SendButtonProps = {
  /** True when the message box has text: shows Send; otherwise Record. */
  hasText: boolean;
  onSend?: () => void;
  onRecord?: () => void;
};

/** 48px accent button next to the message box (SPEC 4.3). */
export function SendButton({ hasText, onSend, onRecord }: SendButtonProps) {
  return (
    <button
      type="button"
      className={styles.send}
      aria-label={hasText ? "Send" : "Record voice message"}
      onClick={hasText ? onSend : onRecord}
    >
      <span className={styles.face} data-shown={!hasText}>
        <Icon name="mic" />
      </span>
      <span className={styles.face} data-shown={hasText}>
        <Icon name="send" />
      </span>
    </button>
  );
}
