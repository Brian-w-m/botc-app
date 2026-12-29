import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { classNames } from "@/components/ui/classNames";
import flow from "./Flow.module.css";
import styles from "./PageLayout.module.css";

export function PageShell(props: ComponentProps<"main">) {
  return (
    <main {...props} className={classNames(styles.shell, props.className)} />
  );
}

export function PageContent({
  children,
  narrow = false,
}: {
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div
      className={classNames(
        styles.content,
        flow.content,
        narrow && styles.narrow,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  children,
  sticky = false,
  compact = false,
}: {
  children: ReactNode;
  sticky?: boolean;
  compact?: boolean;
}) {
  return (
    <header
      className={classNames(
        styles.header,
        sticky && styles.sticky,
        compact && styles.compact,
      )}
    >
      <div className={styles.inner}>{children}</div>
    </header>
  );
}

export function PageTitle(props: ComponentProps<"h1">) {
  return (
    <h1 {...props} className={classNames(styles.title, props.className)} />
  );
}

export function HeaderRow({ children }: { children: ReactNode }) {
  return <div className={styles.toolbar}>{children}</div>;
}

export function BackLink(props: ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={classNames(styles.back, props.className)} />
  );
}
