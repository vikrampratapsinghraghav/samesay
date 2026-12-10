import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./call-controls.module.css";

type CallButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "className" | "children" | "aria-label" | "aria-pressed"
> & {
  icon: IconName;
  /** Spoken name, required: the button has no visible text. */
  label: string;
  /** Toggle state (mute, captions, speaker). Leave out for one-shot buttons like End. */
  active?: boolean | undefined;
  /** end: red hang-up / decline. accept: green answer. */
  tone?: "default" | "end" | "accept";
  /** md 60px (in-call bar), lg 72px (incoming call). */
  size?: "md" | "lg";
  className?: string | undefined;
};

/** Round call control (SPEC 4.19): 60px on the call-control fill, white when active. */
export function CallButton({
  icon,
  label,
  active,
  tone = "default",
  size = "md",
  className,
  type = "button",
  ...rest
}: CallButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      {...(active === undefined ? {} : { "aria-pressed": active })}
      className={cx(
        styles.btn,
        tone !== "default" && styles[tone],
        size === "lg" && styles.lg,
        className,
      )}
    >
      <Icon name={icon} size={size === "lg" ? 30 : 26} />
    </button>
  );
}

type CallControlsProps = {
  /** CallButtons, e.g. mute, camera, captions, flip, end (video) or mute, speaker, translation, end (voice). */
  children: ReactNode;
  /** Spoken name of the group. */
  label?: string;
  className?: string | undefined;
};

/** The frosted bar that holds the in-call buttons, spaced evenly. */
export function CallControls({ children, label = "Call controls", className }: CallControlsProps) {
  return (
    <div role="group" aria-label={label} className={cx(styles.bar, className)}>
      {children}
    </div>
  );
}

type AnswerButtonsProps = {
  /** Picks the accept icon: phone for voice, video camera for video. */
  kind: "voice" | "video";
  onDecline: () => void;
  onAccept: () => void;
  /** Answering: both buttons stop taking taps and Accept says so, so a slow network can't look dead. */
  answering?: boolean;
  className?: string | undefined;
};

/** Incoming call: red Decline and green Accept, each with its word under it. */
export function AnswerButtons({
  kind,
  onDecline,
  onAccept,
  answering = false,
  className,
}: AnswerButtonsProps) {
  return (
    <div className={cx(styles.answer, className)}>
      <div className={styles.choice}>
        <CallButton
          icon="end"
          label="Decline"
          tone="end"
          size="lg"
          disabled={answering}
          onClick={onDecline}
        />
        <span aria-hidden="true">Decline</span>
      </div>
      <div className={styles.choice}>
        <CallButton
          icon={kind === "video" ? "video" : "phone"}
          label={answering ? "Answering…" : "Accept"}
          tone="accept"
          size="lg"
          disabled={answering}
          onClick={onAccept}
        />
        <span aria-hidden="true">{answering ? "Answering…" : "Accept"}</span>
      </div>
    </div>
  );
}
