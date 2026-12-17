import type { MouseEvent } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import styles from "./tab-bar.module.css";

export type Tab = "chats" | "calls" | "settings";

const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: "chats", label: "Chats", icon: "chat" },
  { tab: "calls", label: "Calls", icon: "phone" },
  { tab: "settings", label: "Settings", icon: "settings" },
];

type TabBarProps = {
  current: Tab;
  /** Where each tab links to. */
  hrefFor?: (tab: Tab) => string;
  /** Called instead of a page load, for in-app navigation. */
  onNavigate?: (tab: Tab) => void;
};

/** The one navigation: Chats, Calls, Settings, always labelled (SPEC 4.6). */
export function TabBar({ current, hrefFor = (tab) => `/${tab}`, onNavigate }: TabBarProps) {
  const go = (tab: Tab) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(tab);
  };
  return (
    <nav className={styles.tabbar} aria-label="Main">
      {TABS.map(({ tab, label, icon }) => {
        const open = tab === current;
        return (
          <a
            key={tab}
            href={hrefFor(tab)}
            className={styles.tab}
            aria-current={open ? "page" : undefined}
            onClick={go(tab)}
          >
            <Icon name={icon} size={26} weight={open ? "fill" : "regular"} />
            {label}
          </a>
        );
      })}
    </nav>
  );
}
