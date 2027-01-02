"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PageTitle } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/Button";
import type { PlayerPrivateView } from "@/domain/game/types";
import AbilityNote from "@/components/AbilityNote";
import RoleHeading from "@/components/game/RoleHeading";
import text from "@/components/ui/Typography.module.css";
import surface from "@/components/ui/Surface.module.css";
import role from "@/components/game/PrivateRole.module.css";
import styles from "./PrivateRolePanel.module.css";

type Props = {
  privateView: PlayerPrivateView;
  onAcknowledgeRole: () => void;
};

export default function PrivateRolePanel({
  privateView,
  onAcknowledgeRole,
}: Props) {
  const [revealed, setRevealed] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog.focus({ preventScroll: true });
    function keepFocusInside(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setRevealed(false);
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (document.activeElement === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    function restoreFocus(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        dialog &&
        !dialog.contains(event.target)
      ) {
        dialog.focus({ preventScroll: true });
      }
    }
    function hideWhenBackgrounded() {
      if (document.visibilityState !== "visible") setRevealed(false);
    }
    const hideOnBlur = () => setRevealed(false);
    document.addEventListener("keydown", keepFocusInside);
    document.addEventListener("focusin", restoreFocus);
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    window.addEventListener("blur", hideOnBlur);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keepFocusInside);
      document.removeEventListener("focusin", restoreFocus);
      document.removeEventListener("visibilitychange", hideWhenBackgrounded);
      window.removeEventListener("blur", hideOnBlur);
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    if (!revealed) return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setRevealed(false), 60_000);
    };
    reset();
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
    };
  }, [revealed]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <aside
      className={styles.dialog}
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-introduction-title"
      tabIndex={-1}
    >
      <div className={styles.content}>
        <PageTitle id="role-introduction-title">Your role</PageTitle>
        {!revealed ? (
          <section className={styles.section}>
            <p className={text.subtitle}>
              Turn your screen away or cover it with your hand before you look.
            </p>
            <Button
              fullWidth
              className={styles.action}
              type="button"
              onClick={() => setRevealed(true)}
            >
              Reveal my role
            </Button>
          </section>
        ) : (
          <section className={styles.section}>
            <RoleHeading role={privateView.role} />
            <div className={surface.divider} />
            <p className={role.ability}>{privateView.role.ability}</p>
            <AbilityNote ability={privateView.role.ability} />
            {privateView.information.length > 0 && (
              <div className={role.section}>
                <h3 className={role.title}>Information received</h3>
                <ul className={role.information}>
                  {privateView.information.map((info, index) => (
                    <li key={index + "-" + info}>{info}</li>
                  ))}
                </ul>
              </div>
            )}
            {privateView.prompt && (
              <p className={styles.action}>{privateView.prompt}</p>
            )}
            <Button
              fullWidth
              className={styles.action}
              type="button"
              onClick={onAcknowledgeRole}
            >
              I’ve seen my role
            </Button>
          </section>
        )}
      </div>
    </aside>,
    document.body,
  );
}
