"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle } from "lucide-react";
import type { PlayerPrivateView } from "@/domain/game/types";
import RoleSprite from "@/components/RoleSprite";

type Action = NonNullable<PlayerPrivateView["actions"]>[number];

type PrivateRolePanelProps = {
  privateView?: PlayerPrivateView | null;
  gamePhase?: string;
  roleActions: Action[];
  actionId: string;
  isRoleIntroductionVisible: boolean;
  roleVisible: boolean;
  onToggleRole: () => void;
  onAcknowledgeRole: () => void;
  onSendAction: (action: Action) => Promise<void>;
};

export default function PrivateRolePanel({
  privateView,
  gamePhase,
  roleActions,
  actionId,
  isRoleIntroductionVisible,
  roleVisible,
  onToggleRole,
  onAcknowledgeRole,
  onSendAction,
}: PrivateRolePanelProps) {
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isRoleIntroductionVisible) return;
    const dialogElement = dialogRef.current;
    if (!dialogElement) return;
    const dialog: HTMLElement = dialogElement;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog.focus({ preventScroll: true });

    function keepFocusInside(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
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
      if (event.target instanceof Node && !dialog.contains(event.target)) {
        dialog.focus({ preventScroll: true });
      }
    }

    document.addEventListener("keydown", keepFocusInside);
    document.addEventListener("focusin", restoreFocus);
    return () => {
      document.removeEventListener("keydown", keepFocusInside);
      document.removeEventListener("focusin", restoreFocus);
      previousFocus?.focus();
    };
  }, [isRoleIntroductionVisible]);

  const panel = (
    <aside
      ref={dialogRef}
      role={isRoleIntroductionVisible ? "dialog" : undefined}
      tabIndex={isRoleIntroductionVisible ? -1 : undefined}
      aria-modal={isRoleIntroductionVisible ? true : undefined}
      aria-labelledby={
        isRoleIntroductionVisible ? "role-introduction-title" : undefined
      }
      className={
        isRoleIntroductionVisible
          ? "fixed inset-0 z-50 overflow-y-auto bg-[#0b0d12] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]"
          : "rounded-3xl border border-violet-200/15 bg-gradient-to-br from-violet-300/[0.11] via-[#131720] to-[#131720] p-6 sm:p-7"
      }
    >
      <div
        className={
          isRoleIntroductionVisible
            ? "mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-lg flex-col rounded-3xl border border-violet-200/15 bg-gradient-to-br from-violet-300/[0.11] via-[#131720] to-[#131720] p-6 sm:p-8"
            : ""
        }
      >
        {privateView ? (
          <>
            {!isRoleIntroductionVisible && (
              <button
                type="button"
                aria-pressed={roleVisible}
                onClick={onToggleRole}
                className="w-full rounded-xl border border-violet-200/20 bg-black/20 px-4 py-3 text-left text-sm font-medium text-violet-100 transition hover:bg-black/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200"
              >
                {roleVisible ? "Tap to hide your role" : "Tap to reveal your role"}
              </button>
            )}
            {isRoleIntroductionVisible && (
              <div className="mb-5">
                <p className="text-xs font-medium tracking-[0.18em] text-violet-200">
                  YOUR ROLE
                </p>
              </div>
            )}
            {isRoleIntroductionVisible || roleVisible ? (
              <div className={isRoleIntroductionVisible ? "" : "mt-5"}>
                <div className="mt-3 flex items-center gap-4">
                  <div className="flex size-24 shrink-0 items-center justify-center rounded-2xl border border-violet-200/15 bg-black/20 shadow-inner shadow-black/30">
                    <RoleSprite
                      roleName={privateView.role.name}
                      size={80}
                      className="size-20"
                    />
                  </div>
                  <div>
                    <h2
                      id={
                        isRoleIntroductionVisible
                          ? "role-introduction-title"
                          : undefined
                      }
                      className={
                        isRoleIntroductionVisible
                          ? "text-4xl font-semibold sm:text-5xl"
                          : "text-3xl font-semibold"
                      }
                    >
                      {privateView.role.name}
                    </h2>
                    <p className="mt-2 text-sm capitalize text-zinc-400">
                      {privateView.role.team}
                    </p>
                  </div>
                </div>
                <p className="mt-5 border-t border-white/10 pt-5 text-sm leading-6 text-zinc-300">
                  {privateView.role.ability}
                </p>
                {privateView.information.map((info, index) => (
                  <p
                    key={`${index}-${info}`}
                    className="mt-3 rounded-xl bg-black/20 p-3 text-sm leading-6 text-violet-100/90"
                  >
                    {info}
                  </p>
                ))}
                {privateView.prompt && (
                  <p className="mt-5 text-sm font-medium leading-6 text-white">
                    {privateView.prompt}
                  </p>
                )}
                {!isRoleIntroductionVisible && roleActions.length > 0 && (
                  <div className="mt-5 space-y-2">
                    {roleActions.map((action) => (
                      <button
                        key={action.id}
                        onClick={() => void onSendAction(action)}
                        disabled={Boolean(actionId)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 py-3 font-semibold text-zinc-950 transition hover:bg-violet-200 disabled:cursor-wait disabled:opacity-50"
                      >
                        {actionId === action.id && (
                          <LoaderCircle className="animate-spin" size={16} />
                        )}
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
                {!isRoleIntroductionVisible && roleActions.length === 0 && (
                  <p className="mt-5 text-xs text-zinc-600">
                    {gamePhase === "day"
                      ? "Your nomination and voting options are shown in the Town panel."
                      : "No action is waiting for you. The app will update this view as the game progresses."}
                  </p>
                )}
                {isRoleIntroductionVisible && (
                  <>
                    <p className="mt-5 text-sm leading-6 text-zinc-400">
                      Read your role and private information, then acknowledge
                      when you’re ready to hide it.
                    </p>
                    <button
                      type="button"
                      onClick={onAcknowledgeRole}
                      className="mt-5 w-full rounded-xl bg-violet-300 px-4 py-3 font-semibold text-zinc-950 transition hover:bg-violet-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200"
                    >
                      Acknowledge
                    </button>
                  </>
                )}
              </div>
            ) : (
              <p className="mt-5 text-sm leading-6 text-zinc-400">
                Your role and private information are hidden.
              </p>
            )}
          </>
        ) : (
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-violet-200">
              PRIVATE VIEW
            </p>
            <h2 className="mt-3 text-2xl font-semibold">
              Waiting for your information
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-500">
              Your role and any private information appear here. They are sent
              only to your player session.
            </p>
          </div>
        )}
      </div>
    </aside>
  );

  if (isRoleIntroductionVisible && typeof document !== "undefined") {
    return createPortal(panel, document.body);
  }
  return panel;
}
