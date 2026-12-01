import { useId, type ReactNode } from "react";
import { Icon, type IconName } from "../../design/icon.tsx";
import { cx } from "../../lib/cx.ts";
import { Avatar } from "./avatar.tsx";
import styles from "./settings.module.css";
import { Switch } from "./switch.tsx";

/** Profile card at the top of Settings: 60px avatar, name, phone, caret (SPEC 4.15). */
export function ProfileCard({
  name,
  phone,
  onOpen,
}: {
  name: string;
  phone: string;
  onOpen?: () => void;
}) {
  return (
    <button type="button" className={styles.profile} onClick={onOpen}>
      <Avatar name={name} size="lg" />
      <span className={styles.who}>
        <span className={styles.name}>{name}</span>
        <span className={styles.value}>{phone}</span>
      </span>
      <Icon name="next" size={20} className={styles.caret} />
    </button>
  );
}

/** Two-per-row tile with a duotone icon, for My language and My voice. */
export function SettingsTile({
  icon,
  title,
  value,
  onOpen,
}: {
  icon: IconName;
  title: string;
  value: string;
  onOpen?: () => void;
}) {
  return (
    <button type="button" className={styles.tile} onClick={onOpen}>
      <Icon name={icon} weight="duotone" size={28} />
      <span className={styles.tileTitle}>{title}</span>
      <span className={styles.value}>{value}</span>
    </button>
  );
}

export function SettingsTiles({ children }: { children: ReactNode }) {
  return <div className={styles.tiles}>{children}</div>;
}

/** White group card of 56px rows. */
export function SettingsGroup({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className={styles.group} aria-label={label}>
      {children}
    </ul>
  );
}

type RowProps = {
  icon: IconName;
  label: string;
  /** Text on the right, before the caret. */
  value?: string;
  danger?: boolean;
  onOpen?: () => void;
};

/** A row that opens something: icon, label, optional value, caret. */
export function SettingsRow({ icon, label, value, danger = false, onOpen }: RowProps) {
  return (
    <li>
      <button type="button" className={cx(styles.row, danger && styles.danger)} onClick={onOpen}>
        <Icon name={icon} size={22} />
        <span className={styles.label}>{label}</span>
        {value && <span className={styles.value}>{value}</span>}
        {!danger && <Icon name="next" size={20} className={styles.caret} />}
      </button>
    </li>
  );
}

/** A row with a switch; the whole row toggles it (SPEC 4.14). */
export function SettingsSwitchRow({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: IconName;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const labelId = useId();
  return (
    <li
      className={styles.row}
      onClick={(event) => {
        if (event.target === event.currentTarget || !(event.target instanceof HTMLButtonElement))
          onChange(!checked);
      }}
    >
      <Icon name={icon} size={22} />
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <Switch checked={checked} onChange={onChange} labelledBy={labelId} />
    </li>
  );
}
