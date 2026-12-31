import type { ComponentProps, ReactNode } from "react";
import { classNames } from "./classNames";
import styles from "./FormField.module.css";

type FieldProps = {
  id: string;
  label: string;
  children: ReactNode;
  className?: string;
};

export function FormField({ id, label, children, className }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children}
    </div>
  );
}

type TextFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  groupClassName?: string;
};

export function TextField({
  id,
  label,
  error,
  groupClassName,
  className,
  ...input
}: TextFieldProps) {
  const errorId = error ? id + "Error" : undefined;
  const describedBy =
    classNames(input["aria-describedby"], errorId) || undefined;
  return (
    <FormField id={id} label={label} className={groupClassName}>
      <input
        {...input}
        id={id}
        className={classNames(styles.control, className)}
        aria-invalid={
          error === undefined ? input["aria-invalid"] : Boolean(error)
        }
        aria-describedby={describedBy}
      />
      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </FormField>
  );
}
