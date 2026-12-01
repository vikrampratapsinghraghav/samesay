import { cx } from "../../lib/cx.ts";
import styles from "./avatar.module.css";

const TINTS = 8;

/** Same name, same tint, everywhere (SPEC 4.7: fixed list of 8 warm tints). */
export function tintFor(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return (hash % TINTS) + 1;
}

const segmenter = new Intl.Segmenter();

function firstLetter(name: string): string {
  const first = segmenter.segment(name.trim())[Symbol.iterator]().next();
  return first.done ? "?" : first.value.segment.toLocaleUpperCase();
}

type AvatarProps = {
  name: string;
  /** sm 36 (chat header), md 52 (lists), lg 60 (settings), xl 120 (calls), hero 44 (welcome demo). */
  size?: "sm" | "md" | "lg" | "xl" | "hero";
  photo?: string;
  online?: boolean;
  /** Pulsing ring while they talk on a voice call (stops with reduced motion). */
  speaking?: boolean;
  /** Spoken name. Leave out when the name is written next to the avatar. */
  label?: string;
  className?: string | undefined;
};

/** Photo, or the first letter on a warm tint picked from the name. */
export function Avatar({
  name,
  size = "md",
  photo,
  online = false,
  speaking = false,
  label,
  className,
}: AvatarProps) {
  const letter = firstLetter(name);
  const a11y = label
    ? ({ role: "img", "aria-label": online ? `${label}, online` : label } as const)
    : ({ "aria-hidden": true } as const);
  return (
    <span
      {...a11y}
      className={cx(styles.avatar, styles[size], speaking && styles.speaking, className)}
      style={{
        backgroundColor: `var(--tint-${String(tintFor(name))})`,
        ...(photo ? { backgroundImage: `url(${JSON.stringify(photo)})` } : {}),
      }}
    >
      {!photo && letter}
      {online && <i className={styles.online} />}
    </span>
  );
}
