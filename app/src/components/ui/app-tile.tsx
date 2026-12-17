import type { ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import styles from "./app-tile.module.css";

type Feature = "chat" | "call" | "voice" | "translate";

const ICON: Record<Feature, IconName> = {
  chat: "chats",
  call: "phone-call",
  voice: "mic-stage",
  translate: "translate",
};

type AppTileProps = {
  /** Fixes the colour and icon (SPEC 4.20). */
  feature: Feature;
  /** Word under the tile ("Chat", "Your voice"). */
  label: string;
  className?: string | undefined;
};

/** App-icon tile for welcome and feature screens only, never in chats or lists. */
export function AppTile({ feature, label, className }: AppTileProps) {
  return (
    <div className={cx(styles.item, className)}>
      <span className={cx(styles.tile, styles[feature])}>
        <Icon name={ICON[feature]} weight="fill" size={28} />
      </span>
      {label}
    </div>
  );
}

/** A row of AppTiles, spaced evenly. */
export function AppTiles({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return <div className={cx(styles.row, className)}>{children}</div>;
}
