import { useRef, useState, type ChangeEvent } from "react";
import { cx } from "../../lib/cx.ts";
import { IconButton } from "./icon-button.tsx";
import { SendButton } from "./send-button.tsx";
import styles from "./composer.module.css";

type ComposerProps = {
  /** Written in its own language: the placeholder reads "Write in English". */
  writerLanguage: string;
  /** Gets the trimmed text; the box then clears. */
  onSend: (text: string) => void;
  onAttach?: () => void;
  onRecord?: () => void;
  /** Called while typing, at most every 2 s (for the "typing…" broadcast). */
  onTyping?: () => void;
  className?: string | undefined;
};

const TYPING_EVERY_MS = 2000;

/** Grow the box with its text; CSS max-height stops it at 5 lines, then it scrolls. */
function fitHeight(box: HTMLTextAreaElement) {
  box.style.height = "auto";
  box.style.height = `${String(box.scrollHeight)}px`;
}

/** Attach button, message box and send/record button at the bottom of a chat (SPEC 4.12). */
export function Composer({
  writerLanguage,
  onSend,
  onAttach,
  onRecord,
  onTyping,
  className,
}: ComposerProps) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const lastTyping = useRef(0);
  const trimmed = text.trim();

  const change = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    fitHeight(event.target);
    const now = Date.now();
    if (onTyping && now - lastTyping.current > TYPING_EVERY_MS) {
      lastTyping.current = now;
      onTyping();
    }
  };

  const send = () => {
    if (!trimmed) return;
    onSend(trimmed);
    setText("");
    if (box.current) box.current.style.height = "";
  };

  return (
    <div className={cx(styles.composer, className)}>
      {onAttach && <IconButton icon="plus" label="Attach" onClick={onAttach} />}
      <textarea
        ref={box}
        className={styles.input}
        rows={1}
        value={text}
        onChange={change}
        aria-label="Message"
        placeholder={`Write in ${writerLanguage}`}
      />
      <SendButton hasText={trimmed !== ""} onSend={send} {...(onRecord ? { onRecord } : {})} />
    </div>
  );
}
