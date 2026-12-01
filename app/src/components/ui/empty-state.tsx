import type { ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import styles from "./empty-state.module.css";

type EmptyStateProps = {
  icon: IconName;
  title: string;
  /** One sentence: what this is and how to fill it. */
  text: string;
  /** One primary Button that solves it ("Invite someone"). */
  action?: ReactNode;
};

/** Centred empty list: duotone tile, title, one sentence, one action (SPEC 4.17). */
export function EmptyState({ icon, title, text, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <span className={styles.tile}>
        <Icon name={icon} weight="duotone" size={36} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.text}>{text}</p>
      {action}
    </div>
  );
}
