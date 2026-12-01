import { Icon, type IconName } from "../../design/icon.tsx";
import styles from "./section.module.css";

const COLOURS = [
  "page",
  "sheet",
  "wash",
  "soft",
  "line",
  "ink",
  "ink-2",
  "ink-3",
  "accent",
  "accent-press",
  "accent-soft",
  "error-text",
  "error-wash",
  "warn-text",
  "warn-wash",
  "online",
  "end-call",
];

const TYPE = [
  ["display", "Talk in your language."],
  ["title", "Chats"],
  ["name", "Mexriniso"],
  ["message", "Shall we talk this evening?"],
  ["original", "Bugun kechqurun gaplashamizmi? Oʻzbekcha"],
  ["secondary", "Voice message, 0:16"],
  ["meta", "09:25 · Oʻzbekcha"],
  ["caption", "How are the children?"],
] as const;

const ICONS: IconName[] = ["chat", "phone", "video", "translate", "mic", "warning", "offline"];

/** Colour, type and icon weights. */
export function FoundationsSection() {
  return (
    <section className={styles.section}>
      <h2>Foundations</h2>
      <div className={styles.item}>
        <h3>Colour</h3>
        <div className={styles.swatches}>
          {COLOURS.map((name) => (
            <div key={name} className={styles.swatch}>
              <span style={{ background: `var(--${name})` }} />
              --{name}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.item}>
        <h3>Type</h3>
        {TYPE.map(([token, sample]) => (
          <p key={token} style={{ font: `var(--text-${token})` }}>
            {sample}
          </p>
        ))}
      </div>
      <div className={styles.item}>
        <h3>Icons: regular, fill, duotone</h3>
        {(["regular", "fill", "duotone"] as const).map((weight) => (
          <div key={weight} className={styles.row}>
            {ICONS.map((name) => (
              <Icon key={name} name={name} weight={weight} label={`${name} ${weight}`} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
