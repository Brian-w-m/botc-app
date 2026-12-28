"use client";

import { useId, useState } from "react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/game/ActionChoices";
import AbilityNote from "@/components/AbilityNote";
import RoleHeading from "@/components/game/RoleHeading";

type Props = {
  phase: string;
  privateView?: PlayerPrivateView | null;
  players: PublicGameView["players"];
  currentPlayerId?: string;
  canShowRole: boolean;
  busy: boolean;
  onReveal: () => void;
  onHide: () => void;
  onAction: (action: PlayerPrivateView["actions"][number]) => void;
};

function PrivateInformation({ value }: { value: string }) {
  if (!value.startsWith("Grimoire: ")) return <>{value}</>;
  return (
    <>
      <span>Grimoire</span>
      <ul className="list" style={{ marginTop: 12 }}>
        {value
          .slice("Grimoire: ".length)
          .split("; ")
          .map((entry, index) => (
            <li className="list-row" key={index + entry}>
              {entry}
            </li>
          ))}
      </ul>
    </>
  );
}

export default function PrivateRoleView({
  phase,
  privateView,
  players,
  currentPlayerId,
  canShowRole,
  busy,
  onReveal,
  onHide,
  onAction,
}: Props) {
  const gossipFieldId = useId();
  const [gossipStatement, setGossipStatement] = useState("");
  const roleActions =
    privateView?.actions.filter(
      (action) =>
        action.command.type !== "NOMINATE" &&
        action.command.type !== "VOTE" &&
        action.command.type !== "SLAYER_SHOT" &&
        action.command.type !== "DAY_ROLE_CLAIM" &&
        action.command.type !== "ADVANCE_VOTE" &&
        action.command.type !== "ADVANCE_NOMINATION" &&
        action.command.type !== "OPEN_NOMINATIONS" &&
        action.command.type !== "CLOSE_NOMINATIONS",
    ) ?? [];
  const needsNightChoice =
    phase === "night" &&
    roleActions.some((action) => action.command.type === "NIGHT_CHOOSE");
  const slayerClaimActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) => action.command.type === "SLAYER_SHOT",
        ) ?? [])
      : [];
  const cannibalAbilityActions =
    privateView?.role.id === "cannibal" &&
    slayerClaimActions.length > 0 &&
    slayerClaimActions.every((action) => action.label.startsWith("Choose "));
  const gossipClaimActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) =>
            action.command.type === "DAY_ROLE_CLAIM" &&
            action.command.roleId === "gossip",
        ) ?? [])
      : [];
  const otherClaimActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) =>
            action.command.type === "DAY_ROLE_CLAIM" &&
            action.command.roleId !== "gossip",
        ) ?? [])
      : [];

  return (
    <section className="section">
      {!privateView ? (
        <h2 className="section-title">Waiting for your role</h2>
      ) : !canShowRole ? (
        <>
          <p className="section-subtitle">
            Turn your screen away or cover it with your hand before you look.
          </p>
          <button
            className="btn btn--full"
            style={{ marginTop: 16 }}
            onClick={onReveal}
          >
            Reveal my role
          </button>
        </>
      ) : (
        <>
          <RoleHeading role={privateView.role} />
          <div className="divider" />
          <p className="ability-text">{privateView.role.ability}</p>
          <AbilityNote ability={privateView.role.ability} />
          {roleActions.length > 0 && (
            <div
              className={
                needsNightChoice ? "panel role-action" : "role-section"
              }
            >
              {needsNightChoice && (
                <h3 className="action-title">Action needed now</h3>
              )}
              <ActionChoices
                actions={roleActions}
                players={players}
                onAction={onAction}
                busy={busy}
                label="Player"
                selfId={currentPlayerId}
                selfTargetWarning={
                  privateView.role.name === "Imp"
                    ? "Choosing yourself kills you tonight. If an eligible Minion is alive, they become the Imp."
                    : undefined
                }
              />
            </div>
          )}
          {phase === "night" && !needsNightChoice && (
            <div className="role-section" role="status">
              <h3 className="role-section__title">
                {privateView.mayActAtNight
                  ? "No action needed right now"
                  : "No night action"}
              </h3>
              <p className="muted small" style={{ margin: 0 }}>
                {privateView.mayActAtNight
                  ? "If you need to do something tonight, it will appear here."
                  : "You don't need to do anything at night."}
              </p>
            </div>
          )}
          {gossipClaimActions.length > 0 && (
            <details className="role-section">
              <summary className="event-summary">Claim Gossip</summary>
              <div style={{ marginTop: 16 }}>
                <label className="field-label" htmlFor={gossipFieldId}>
                  Public statement
                </label>
                <textarea
                  className="field"
                  id={gossipFieldId}
                  value={gossipStatement}
                  maxLength={500}
                  rows={3}
                  onChange={(event) => setGossipStatement(event.target.value)}
                  placeholder="Enter your statement"
                />
                <button
                  className="btn btn--full"
                  style={{ marginTop: 12 }}
                  disabled={busy || !gossipStatement.trim()}
                  onClick={() => {
                    const action = gossipClaimActions[0];
                    if (!action) return;
                    onAction({
                      ...action,
                      command: {
                        ...action.command,
                        statementText: gossipStatement.trim(),
                      },
                    });
                    setGossipStatement("");
                  }}
                >
                  Announce statement
                </button>
              </div>
            </details>
          )}
          {otherClaimActions.length > 0 && (
            <details className="role-section">
              <summary className="event-summary">
                Make another role claim
              </summary>
              <div style={{ marginTop: 16 }}>
                <ActionChoices
                  actions={otherClaimActions}
                  players={players}
                  onAction={onAction}
                  busy={busy}
                  label="Player"
                />
              </div>
            </details>
          )}
          {slayerClaimActions.length > 0 && (
            <details className="role-section">
              <summary className="event-summary">
                {cannibalAbilityActions
                  ? "Claim Slayer (optional)"
                  : privateView.role.id === "slayer"
                    ? "Use Slayer ability (optional)"
                    : "Claim Slayer (optional)"}
              </summary>
              <p className="section-subtitle">
                {cannibalAbilityActions
                  ? "Your shot is announced to the table. If your ability works and you choose the Demon, they die."
                  : privateView.role.id === "slayer"
                    ? privateView.role.ability
                    : "Anyone can claim Slayer during the day. Your shot is announced to the table; only a real Slayer can kill."}
              </p>
              <div style={{ marginTop: 16 }}>
                <ActionChoices
                  actions={slayerClaimActions}
                  players={players}
                  onAction={onAction}
                  busy={busy}
                  label="Player"
                />
              </div>
            </details>
          )}
          {privateView.information.length > 0 && (
            <section className="role-section">
              <h3 className="role-section__title">Information received</h3>
              <ul className="notice-list">
                {[...privateView.information].reverse().map((info, index) => (
                  <li key={index + "-" + info}>
                    <PrivateInformation value={info} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--full"
            style={{ marginTop: 16 }}
            onClick={onHide}
          >
            Hide my role
          </button>
        </>
      )}
    </section>
  );
}
