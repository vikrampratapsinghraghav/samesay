import { cx } from "../../lib/cx.ts";
import styles from "./caption.module.css";

type CaptionProps = {
  /** Who is speaking ("Mexriniso", "You"). */
  speaker: string;
  /** What they said, in the reader's language. */
  text: string;
  /** What they said, as spoken. */
  original: string;
  /** BCP 47 tag of the original (e.g. "uz") so screen readers pronounce it right. */
  originalLang?: string | undefined;
  /** dark: over video (default). light: on the voice call background. */
  tone?: "dark" | "light";
  className?: string | undefined;
};

/** Live call caption (SPEC 4.19): reader's language large, the original under it. */
export function Caption({
  speaker,
  text,
  original,
  originalLang,
  tone = "dark",
  className,
}: CaptionProps) {
  return (
    <div aria-live="polite" className={cx(styles.cap, tone === "light" && styles.light, className)}>
      <span className={styles.who}>{speaker}</span>
      <p className={styles.text}>{text}</p>
      <p className={styles.orig} {...(originalLang ? { lang: originalLang } : {})}>
        {original}
      </p>
    </div>
  );
}
