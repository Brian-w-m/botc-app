import type { ComponentProps } from "react";
import { classNames } from "./classNames";
import styles from "./Feedback.module.css";

type Props = ComponentProps<"p"> & { tone?: "error" | "success" };

export function Feedback({ tone = "error", className, ...props }: Props) {
  return <p {...props} className={classNames(styles[tone], className)} />;
}
