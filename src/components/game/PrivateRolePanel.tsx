"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PlayerPrivateView } from "@/domain/game/types";
import AbilityNote from "@/components/AbilityNote";
import RoleSprite from "@/components/RoleSprite";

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
  const longestRoleWord = privateView.role.name
    .split(" ")
    .reduce((longest, word) => Math.max(longest, word.length), 0);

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
        <span id="role-introduction-title" className="ribbon">
          Your role
        </span>
        {!revealed ? (
          <section className="panel panel--now">
            <p className="section-subtitle">
              Turn your screen away or cover it with your hand before you look.
            </p>
            <button
              className="btn btn--full"
              type="button"
              style={{ marginTop: 22 }}
              onClick={() => setRevealed(true)}
            >
              Reveal my role
            </button>
          </section>
        ) : (
          <section className="panel panel--now">
            <div className="icon-frame icon-frame--large">
              <RoleSprite roleName={privateView.role.name} size={88} />
            </div>
            <h2
              className={
                "private-role-name" +
                (longestRoleWord >= 12
                  ? " private-role-name--very-long"
                  : longestRoleWord >= 10
                    ? " private-role-name--long"
                    : "")
              }
            >
              {privateView.role.name}
            </h2>
            <p
              className={
                "team-tag team-tag--" + privateView.role.team.toLowerCase()
              }
            >
              {privateView.role.team}
            </p>
            <div className="divider" />
            <p className="ability-text">{privateView.role.ability}</p>
            <AbilityNote ability={privateView.role.ability} />
            {privateView.information.length > 0 && (
              <div className="panel panel--now" style={{ marginTop: 22 }}>
                <h3 className="section-title" style={{ fontSize: 21 }}>
                  Information received
                </h3>
                <ul className="notice-list" style={{ marginTop: 12 }}>
                  {privateView.information.map((info, index) => (
                    <li key={index + "-" + info}>{info}</li>
                  ))}
                </ul>
              </div>
            )}
            {privateView.prompt && (
              <p style={{ marginTop: 20 }}>{privateView.prompt}</p>
            )}
            <button
              className="btn btn--full"
              type="button"
              style={{ marginTop: 22 }}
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
