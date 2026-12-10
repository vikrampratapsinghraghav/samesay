import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Avatar } from "./avatar.tsx";
import { SkeletonBar } from "./skeleton.tsx";
import styles from "./bubble.module.css";

/** Your message's delivery: pending = one grey tick, sent = one tick, read = two ticks, failed = "Not sent". */
import type { BubbleStatus } from "@samesay/core";

// Defined in core so view models and screens agree on it.
export type { BubbleStatus };

export type VoiceNote = {
  /** "0:16" */
  duration: string;
  /** How much has played, 0 to 1. */
  progress?: number;
  playing?: boolean;
  onPlayToggle?: () => void;
};

export type BubblePhoto = {
  /** Left out: a placeholder picture is drawn. */
  src?: string;
  /** What the photo shows, for screen readers. */
  alt: string;
};

type BubbleProps = {
  side: "theirs" | "mine";
  /** In the reader's language: the message, the voice transcript or the photo caption. */
  text?: string;
  /** The other language: for theirs what they wrote, for yours what they read. */
  original?: string;
  /** Written out, e.g. "Oʻzbekcha". Never a code. */
  originalLanguage?: string;
  /** First bubble of a group: tail corner and extra space above. */
  first?: boolean;
  time?: string;
  /** Your messages only. */
  status?: BubbleStatus;
  /** Their message is still being translated: the original shows, the text is loading. */
  translating?: boolean;
  onRetry?: () => void;
  /** Why a failed message failed (default "Not sent"), e.g. "Not translated". */
  failedLabel?: string;
  voice?: VoiceNote;
  photo?: BubblePhoto;
  /** Group chats only: shown above their first bubble. */
  author?: { name: string; photo?: string };
  /** Controlled: whether the original line is hidden (remember it per chat). */
  altHidden?: boolean;
  onAltHiddenChange?: (hidden: boolean) => void;
  /** Uncontrolled start value. */
  defaultAltHidden?: boolean;
};

const TICKS = {
  pending: { icon: "check", label: "Sending" },
  sent: { icon: "check", label: "Sent" },
  read: { icon: "checks", label: "Read" },
} as const;

function useAltHidden(
  controlled: boolean | undefined,
  onChange: ((hidden: boolean) => void) | undefined,
  initial: boolean,
) {
  const [own, setOwn] = useState(initial);
  const hidden = controlled ?? own;
  const toggle = () => {
    setOwn(!hidden);
    onChange?.(!hidden);
  };
  return [hidden, toggle] as const;
}

function Voice({ voice }: { voice: VoiceNote }) {
  const played = Math.min(1, Math.max(0, voice.progress ?? 0));
  return (
    <div className={styles.voice}>
      <button
        type="button"
        className={styles.play}
        aria-label={voice.playing ? "Pause voice message" : "Play voice message"}
        onClick={voice.onPlayToggle}
      >
        <Icon name={voice.playing ? "pause" : "play"} weight="fill" size={16} />
      </button>
      <span
        className={styles.wave}
        style={{ "--played": `${String(played * 100)}%` } as CSSProperties}
        aria-hidden
      />
      <span className={styles.duration}>{voice.duration}</span>
    </div>
  );
}

function Photo({ photo }: { photo: BubblePhoto }) {
  return (
    <div className={styles.photoWrap}>
      {photo.src ? (
        <img className={styles.photo} src={photo.src} alt={photo.alt} />
      ) : (
        <div className={cx(styles.photo, styles.photoMock)} role="img" aria-label={photo.alt} />
      )}
    </div>
  );
}

type MetaProps = {
  side: BubbleProps["side"];
  time: string | undefined;
  status: BubbleStatus | undefined;
};

function Meta({ side, time, status }: MetaProps) {
  const tick = side === "mine" && status && status !== "failed" ? TICKS[status] : undefined;
  if (!time && !tick) return null;
  return (
    <div className={styles.meta}>
      {time}
      {tick && (
        <Icon
          name={tick.icon}
          size={16}
          label={tick.label}
          className={status === "pending" ? styles.tickPending : styles.tick}
        />
      )}
    </div>
  );
}

/**
 * One message (SPEC 4.10): the reader's language on top, the other language underneath.
 * Tapping the text shows or hides the original line. The text is a real button with
 * aria-expanded (and aria-controls on the original), so keyboard and screen-reader users
 * get the same toggle; play and retry stay separate buttons beside it, never nested.
 */
export function Bubble({
  side,
  text,
  original,
  originalLanguage,
  first = false,
  time,
  status,
  translating = false,
  onRetry,
  failedLabel = "Not sent",
  voice,
  photo,
  author,
  altHidden,
  onAltHiddenChange,
  defaultAltHidden = false,
}: BubbleProps) {
  const altId = useId();
  const [hidden, toggle] = useAltHidden(altHidden, onAltHiddenChange, defaultAltHidden);
  const mine = side === "mine";
  const failed = mine && status === "failed";
  const hasAlt = Boolean(original);
  // While translating the original is the only readable text, so it always shows.
  const canToggle = hasAlt && !translating;
  const altShown = hasAlt && (translating || !hidden);

  const content: ReactNode = (
    <>
      {translating ? (
        <span className={styles.loading}>
          <SkeletonBar width="85%" />
          <SkeletonBar width="60%" />
        </span>
      ) : (
        text && <span className={cx(styles.main, voice && styles.transcript)}>{text}</span>
      )}
      {hasAlt && (
        <span id={altId} className={styles.alt} hidden={!altShown}>
          {originalLanguage && <span className={styles.altLang}>{originalLanguage}</span>}
          {original}
        </span>
      )}
      {translating && (
        <span className={styles.translating}>
          <Icon name="translate" size={16} />
          Translating…
        </span>
      )}
    </>
  );

  const hasContent = translating || Boolean(text) || hasAlt;

  return (
    <div className={cx(styles.msg, mine ? styles.mine : styles.theirs, first && styles.first)}>
      {author && first && !mine && (
        <div className={styles.author}>
          <Avatar name={author.name} size="sm" {...(author.photo ? { photo: author.photo } : {})} />
          <span className={styles.authorName}>{author.name}</span>
        </div>
      )}
      <div
        className={cx(
          styles.bubble,
          translating && styles.isTranslating,
          failed && styles.failed,
          photo && styles.withPhoto,
        )}
      >
        {photo && <Photo photo={photo} />}
        {voice && <Voice voice={voice} />}
        {hasContent &&
          (canToggle ? (
            <button
              type="button"
              className={styles.content}
              aria-expanded={!hidden}
              aria-controls={altId}
              onClick={toggle}
            >
              {content}
            </button>
          ) : (
            <div className={styles.content}>{content}</div>
          ))}
      </div>
      {failed ? (
        <div className={styles.failRow}>
          <span className={styles.notSent} role="alert">
            <Icon name="warning" size={16} />
            {failedLabel}
          </span>
          <button type="button" className={styles.retry} onClick={onRetry}>
            <Icon name="retry" size={16} />
            Try again
          </button>
        </div>
      ) : (
        <Meta side={side} time={time} status={status} />
      )}
    </div>
  );
}

type MessageListProps = {
  children: ReactNode;
  /** Spoken name, e.g. "Messages with Mexriniso". */
  label?: string;
  className?: string | undefined;
};

/** The chat's message column on --wash; new messages are announced politely. */
export function MessageList({ children, label = "Messages", className }: MessageListProps) {
  return (
    <div role="log" aria-live="polite" aria-label={label} className={cx(styles.list, className)}>
      {children}
    </div>
  );
}
