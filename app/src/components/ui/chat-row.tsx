import type { ReactNode } from "react";
import { Icon } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Avatar } from "./avatar.tsx";
import { Badge } from "./badge.tsx";
import styles from "./chat-row.module.css";

/** What the last message in the chat was. `own` = you sent it ("You:" prefix). */
export type LastMessage =
  | { kind: "text"; text: string; own?: boolean }
  | { kind: "voice"; duration: string; own?: boolean }
  | { kind: "photo"; own?: boolean }
  | { kind: "failed" };

type ChatRowProps = {
  name: string;
  photo?: string;
  online?: boolean;
  last: LastMessage;
  /** "09:25", "Yesterday", "12 Nov". */
  time: string;
  /** Unread count; 0 or left out = read. */
  unread?: number;
  onClick?: () => void;
};

function previewText(last: Exclude<LastMessage, { kind: "failed" }>): string {
  if (last.kind === "voice") return `Voice message, ${last.duration}`;
  if (last.kind === "photo") return "Photo";
  return last.text;
}

function Preview({ last }: { last: LastMessage }) {
  if (last.kind === "failed") {
    return (
      <span className={cx(styles.preview, styles.failed)}>
        <Icon name="warning" size={16} />
        Not sent
      </span>
    );
  }
  return (
    <span className={styles.preview}>
      {last.own && <span className={styles.you}>You: </span>}
      {previewText(last)}
    </span>
  );
}

/** One chat in the Chats list (SPEC 4.8). The whole row is one tap target. Use inside ChatList. */
export function ChatRow({
  name,
  photo,
  online = false,
  last,
  time,
  unread = 0,
  onClick,
}: ChatRowProps) {
  const isUnread = unread > 0;
  return (
    <li>
      <button type="button" className={styles.row} onClick={onClick}>
        <Avatar name={name} online={online} {...(photo ? { photo } : {})} />
        <span className={styles.body}>
          <span className={styles.name}>
            {name}
            {online && <span className="visually-hidden">, online</span>}
          </span>
          <Preview last={last} />
        </span>
        <span className={styles.side}>
          <span className={cx(styles.time, isUnread && styles.unread)}>{time}</span>
          <Badge count={unread} />
        </span>
      </button>
    </li>
  );
}

type ChatListProps = {
  /** ChatRow or CallRow items (each renders its own `<li>`). */
  children: ReactNode;
  /** Spoken name of the list, e.g. "Chats" or "Recent calls". */
  label?: string;
  className?: string | undefined;
};

/** A list of chat or call rows with a 1px line between rows, not after the last (SPEC 4.8). */
export function ChatList({ children, label, className }: ChatListProps) {
  return (
    <ul aria-label={label} className={cx(styles.list, className)}>
      {children}
    </ul>
  );
}
