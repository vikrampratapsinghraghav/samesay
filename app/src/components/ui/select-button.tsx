import { Icon, type IconName } from "../../design/icon.tsx";
import type { FieldControlProps } from "./field.tsx";
import styles from "./select-button.module.css";

type SelectButtonProps = Partial<FieldControlProps> & {
  value: string;
  icon?: IconName;
  /** Opens the picker (a sheet). */
  onPick?: () => void;
};

/** Boxed 54px picker button that shows the current choice ("English"). */
export function SelectButton({ value, icon, onPick, ...control }: SelectButtonProps) {
  return (
    <button {...control} type="button" className={styles.select} onClick={onPick}>
      {icon && <Icon name={icon} />}
      <span className={styles.value}>{value}</span>
      <Icon name="down" size={20} className={styles.caret} />
    </button>
  );
}
