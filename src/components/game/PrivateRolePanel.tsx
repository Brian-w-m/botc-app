"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PlayerPrivateView } from "@/domain/game/types";
import AbilityNote from "@/components/AbilityNote";
import RoleHeading from "@/components/game/RoleHeading";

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
      className="role-introduction"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-introduction-title"
      tabIndex={-1}
    >
      <div className="role-introduction__content">
        <h1
          id="role-introduction-title"
          className="page-title page-title--display"
        >
          Your role
        </h1>
        {!revealed ? (
          <section className="section">
            <p className="section-subtitle">
              Turn your screen away or cover it with your hand before you look.
            </p>
            <button
              className="btn btn--full"
              type="button"
              style={{ marginTop: 16 }}
              onClick={() => setRevealed(true)}
            >
              Reveal my role
            </button>
          </section>
        ) : (
          <section className="section">
            <RoleHeading role={privateView.role} />
            <div className="divider" />
            <p className="ability-text">{privateView.role.ability}</p>
            <AbilityNote ability={privateView.role.ability} />
            {privateView.information.length > 0 && (
              <div className="role-section">
                <h3 className="role-section__title">Information received</h3>
                <ul className="notice-list">
                  {privateView.information.map((info, index) => (
                    <li key={index + "-" + info}>{info}</li>
                  ))}
                </ul>
              </div>
            )}
            {privateView.prompt && (
              <p style={{ marginTop: 16 }}>{privateView.prompt}</p>
            )}
            <button
              className="btn btn--full"
              type="button"
              style={{ marginTop: 16 }}
              onClick={onAcknowledgeRole}
            >
              I’ve seen my role
            </button>
          </section>
        )}
      </div>
    </aside>,
    document.body,
  );
}
