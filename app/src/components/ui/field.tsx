import { useId, type ReactNode } from "react";
import { Icon } from "../../design/icon.tsx";
import styles from "./field.module.css";

/** Props a Field hands to its control so label, help and error are linked. */
export type FieldControlProps = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

type FieldProps = {
  label: string;
  hint?: string;
  /** What went wrong and what to do. Replaces the hint and marks the control invalid. */
  error?: string | undefined;
  children: (control: FieldControlProps) => ReactNode;
};

/** Label above, control, then help or error below (SPEC 4.4). */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  const control: FieldControlProps = {
    id,
    ...(note ? { "aria-describedby": noteId } : {}),
    ...(error ? { "aria-invalid": true } : {}),
  };
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children(control)}
      {error ? (
        <p id={noteId} className={styles.error} role="alert">
          <Icon name="warning" size={16} />
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
