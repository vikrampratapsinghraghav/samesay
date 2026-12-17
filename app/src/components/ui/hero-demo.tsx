import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Avatar } from "./avatar.tsx";
import styles from "./hero-demo.module.css";

type HeroDemoProps = {
  /** Name behind the left avatar (the person writing in the other language). */
  theirName?: string;
  /** Name behind the right avatar (the visitor). */
  yourName?: string;
  /** Their message as written. */
  original?: string;
  /** Their message in the visitor's language. */
  translated?: string;
  /** Note under the translated line. */
  translatedNote?: string;
  /** The visitor's reply, in their language. */
  reply?: string;
  /** Note under the reply. */
  replyNote?: string;
  /** Spoken description of the whole demo. */
  label?: string;
  className?: string | undefined;
};

/**
 * Welcome hero (SPEC 4.20): an 8s CSS loop where a message turns into the
 * reader's language and a reply goes back. A still picture with reduced motion.
 */
export function HeroDemo({
  theirName = "Mexriniso",
  yourName = "James",
  original = "Salom! Qalaysiz?",
  translated = "Hi! How are you?",
  translatedNote = "Translated from Oʻzbekcha",
  reply = "I'm great, thank you!",
  replyNote = "Sent as Oʻzbekcha",
  label = "A message in Oʻzbekcha turns into English, and a reply goes back",
  className,
}: HeroDemoProps) {
  return (
    <div role="img" aria-label={label} className={cx(styles.demo, className)}>
      <div aria-hidden="true" className={styles.stage}>
        <span className={cx(styles.avatar, styles.themAvatar)}>
          <Avatar name={theirName} size="hero" />
        </span>
        <div className={cx(styles.bub, styles.them)}>
          <span className={styles.typing}>
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.dot} />
          </span>
          <span className={styles.from}>{original}</span>
          <span className={styles.to}>{translated}</span>
          <span className={cx(styles.note, styles.toNote)}>
            <Icon name="translate" weight="fill" size={16} />
            {translatedNote}
          </span>
        </div>
        <div className={cx(styles.bub, styles.you)}>
          {reply}
          <span className={styles.note}>{replyNote}</span>
        </div>
        <span className={cx(styles.avatar, styles.youAvatar)}>
          <Avatar name={yourName} size="hero" />
        </span>
      </div>
    </div>
  );
}
