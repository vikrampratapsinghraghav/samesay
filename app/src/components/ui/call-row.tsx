import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Avatar } from "./avatar.tsx";
import { IconButton } from "./icon-button.tsx";
import styles from "./call-row.module.css";

import type { CallDirection } from "@samesay/core";

// Defined in core so view models and screens agree on it.
export type { CallDirection };

type CallRowProps = {
  name: string;
  photo?: string;
  direction: CallDirection;
  /** How long the call lasted, e.g. "24 min". Shown for incoming and outgoing calls. */
  duration?: string;
  /** Voice or video: the call-back button matches the last call. */
  media?: "voice" | "video";
  onCallBack?: () => void;
};

const DIRECTION: Record<CallDirection, { icon: IconName; text: string }> = {
  incoming: { icon: "call-in", text: "Incoming" },
  outgoing: { icon: "call-out", text: "Outgoing" },
  "no-answer": { icon: "call-out", text: "No answer" },
  missed: { icon: "missed", text: "Missed" },
};

/** One call in the Calls list (SPEC 4.9): who, which way, how long, and a call-back button. Use inside ChatList. */
export function CallRow({
  name,
  photo,
  direction,
  duration,
  media = "voice",
  onCallBack,
}: CallRowProps) {
  const { icon, text } = DIRECTION[direction];
  const showDuration = duration && (direction === "incoming" || direction === "outgoing");
  const missed = direction === "missed";
  return (
    <li className={cx(styles.row, missed && styles.missed)}>
      <Avatar name={name} {...(photo ? { photo } : {})} />
      <span className={styles.body}>
        <span className={styles.name}>{name}</span>
        <span className={styles.preview}>
          <Icon name={icon} size={16} />
          {showDuration ? `${text} · ${duration}` : text}
        </span>
      </span>
      <IconButton
        tone="accent"
        icon={media === "video" ? "video" : "phone"}
        label={media === "video" ? `Video call ${name}` : `Call ${name}`}
        onClick={onCallBack}
      />
    </li>
  );
}
