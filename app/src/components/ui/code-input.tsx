import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import styles from "./code-input.module.css";

const LENGTH = 6;

type CodeInputProps = {
  /** Digits typed so far (0–6). */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  /** Id of the text that explains an error, read after each box's name. */
  describedBy?: string | undefined;
};

function digitsOnly(text: string): string {
  return text.replace(/\D/g, "").slice(0, LENGTH);
}

/** What was typed into a box, without the digit that was already there. */
function newDigits(boxValue: string, old: string | undefined): string {
  const digits = digitsOnly(boxValue);
  if (!old || digits.length < 2) return digits;
  if (digits.startsWith(old)) return digits.slice(1);
  if (digits.endsWith(old)) return digits.slice(0, -1);
  return digits;
}

/** Six boxes for the texted code; typing moves on, paste fills all six (SPEC 4.4). */
export function CodeInput({ value, onChange, invalid = false, describedBy }: CodeInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  // Focus moves before React re-renders, so onFocus reads the newest value from here.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const focusBox = (index: number) => {
    boxes.current[Math.min(Math.max(index, 0), LENGTH - 1)]?.focus();
  };

  const typeAt = (index: number, text: string) => {
    const typed = digitsOnly(text);
    if (!typed) return;
    // Replace from this box on; digits after what was typed stay.
    const next = digitsOnly(value.slice(0, index) + typed + value.slice(index + typed.length));
    latest.current = next;
    onChange(next);
    focusBox(next.length);
  };

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Backspace") return;
    event.preventDefault();
    const cut = value[index] === undefined ? index - 1 : index;
    if (cut < 0) return;
    latest.current = value.slice(0, cut);
    onChange(latest.current);
    focusBox(cut);
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = digitsOnly(event.clipboardData.getData("text"));
    if (!pasted) return;
    latest.current = pasted;
    onChange(pasted);
    focusBox(pasted.length);
  };

  return (
    <div className={styles.code} role="group" aria-label="6-digit code">
      {Array.from({ length: LENGTH }, (_, index) => (
        <input
          key={index}
          ref={(el) => {
            boxes.current[index] = el;
          }}
          className={styles.box}
          aria-label={`Digit ${String(index + 1)} of ${String(LENGTH)}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={LENGTH}
          value={value[index] ?? ""}
          onChange={(event) => {
            typeAt(index, newDigits(event.target.value, value[index]));
          }}
          onKeyDown={(event) => {
            onKeyDown(index, event);
          }}
          onPaste={onPaste}
          onFocus={(event) => {
            // Always type into the first empty box.
            if (index > latest.current.length) focusBox(latest.current.length);
            else event.target.select();
          }}
        />
      ))}
    </div>
  );
}
