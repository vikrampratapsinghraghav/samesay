import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Switch } from "./switch.tsx";
import styles from "./language-bar.module.css";

type LanguageBarProps = {
  /** Written in its own language: "English". */
  writerLanguage: string;
  /** Written in its own language: "Oʻzbekcha". */
  readerLanguage: string;
  /** Translation on or off. */
  translate: boolean;
  onTranslateChange: (on: boolean) => void;
  /** Opens the language sheet. */
  onPick?: () => void;
  className?: string | undefined;
};

/** Above the composer: who writes and reads which language, and the translate switch (SPEC 4.11). */
export function LanguageBar({
  writerLanguage,
  readerLanguage,
  translate,
  onTranslateChange,
  onPick,
  className,
}: LanguageBarProps) {
  return (
    <div className={cx(styles.bar, !translate && styles.off, className)}>
      <button type="button" className={styles.pick} aria-haspopup="dialog" onClick={onPick}>
        <span className={styles.label}>
          {translate ? "You write · they read" : "Translation is off"}
        </span>
        {translate ? (
          <span className={styles.pair}>
            {writerLanguage}
            <Icon name="next" size={16} />
            <span className="visually-hidden">to</span>
            {readerLanguage}
          </span>
        ) : (
          <span className={styles.pair}>You both see the original</span>
        )}
      </button>
      <span className={styles.toggle}>
        <Icon name="translate" size={16} />
        <Switch size="sm" label="Translate" checked={translate} onChange={onTranslateChange} />
      </span>
    </div>
  );
}
