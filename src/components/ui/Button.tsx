import Link from "next/link";
import type { ComponentProps } from "react";
import { classNames } from "./classNames";
import styles from "./Button.module.css";

type ButtonAppearance = {
  variant?: "primary" | "secondary";
  size?: "small" | "compact";
  fullWidth?: boolean;
  className?: string;
};

// The same visual treatment is also used on native disclosure and select controls.
export function buttonClassName({
  variant,
  size,
  fullWidth,
  className,
}: ButtonAppearance) {
  return classNames(
    styles.button,
    variant === "secondary" && styles.secondary,
    size && styles[size],
    fullWidth && styles.full,
    className,
  );
}

export function Button({
  variant,
  size,
  fullWidth,
  className,
  ...props
}: ComponentProps<"button"> & ButtonAppearance) {
  return (
    <button
      {...props}
      className={buttonClassName({ variant, size, fullWidth, className })}
    />
  );
}

export function ButtonLink({
  variant,
  size,
  fullWidth,
  className,
  ...props
}: ComponentProps<typeof Link> & ButtonAppearance) {
  return (
    <Link
      {...props}
      className={buttonClassName({ variant, size, fullWidth, className })}
    />
  );
}
