"use client";

import { useId, useState } from "react";
import { classNames } from "@/components/ui/classNames";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/game/ActionChoices";
import AbilityNote from "@/components/AbilityNote";
import RoleHeading from "@/components/game/RoleHeading";
import list from "@/components/ui/List.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import surface from "@/components/ui/Surface.module.css";
import role from "@/components/game/PrivateRole.module.css";
import disclosure from "@/components/ui/Disclosure.module.css";
import field from "@/components/ui/FormField.module.css";
import styles from "./PrivateRoleView.module.css";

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
      <ul className={classNames(list.list, styles.grimoire)}>
        {value
          .slice("Grimoire: ".length)
          .split("; ")
          .map((entry, index) => (
            <li className={list.row} key={index + entry}>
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
    <section className={flow.section}>
      {!privateView ? (
        <h2 className={text.heading}>Waiting for your role</h2>
      ) : !canShowRole ? (
        <>
          <p className={text.subtitle}>
            Turn your screen away or cover it with your hand before you look.
          </p>
          <Button fullWidth className={styles.action} onClick={onReveal}>
            Reveal my role
          </Button>
        </>
      ) : (
        <>
          <RoleHeading role={privateView.role} />
          <div className={surface.divider} />
          <p className={role.ability}>{privateView.role.ability}</p>
          <AbilityNote ability={privateView.role.ability} />
          {roleActions.length > 0 && (
            <div
              className={
                needsNightChoice
                  ? classNames(surface.panel, styles.action)
                  : role.section
              }
            >
              {needsNightChoice && (
                <h3 className={role.prompt}>Action needed now</h3>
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
            <div className={role.section} role="status">
              <h3 className={role.title}>
                {privateView.mayActAtNight
                  ? "No action needed right now"
                  : "No night action"}
              </h3>
              <p className={text.supportingText}>
                {privateView.mayActAtNight
                  ? "If you need to do something tonight, it will appear here."
                  : "You don't need to do anything at night."}
              </p>
            </div>
          )}
          {gossipClaimActions.length > 0 && (
            <details className={role.section}>
              <summary className={disclosure.summary}>Claim Gossip</summary>
              <div className={styles.action}>
                <FormField id={gossipFieldId} label="Public statement">
                  <textarea
                    className={field.control}
                    id={gossipFieldId}
                    value={gossipStatement}
                    maxLength={500}
                    rows={3}
                    onChange={(event) => setGossipStatement(event.target.value)}
                    placeholder="Enter your statement"
                  />
                </FormField>
                <Button
                  fullWidth
                  className={styles.action}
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
                </Button>
              </div>
            </details>
          )}
          {otherClaimActions.length > 0 && (
            <details className={role.section}>
              <summary className={disclosure.summary}>
                Make another role claim
              </summary>
              <div className={styles.action}>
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
            <details className={role.section}>
              <summary className={disclosure.summary}>
                {cannibalAbilityActions
                  ? "Claim Slayer (optional)"
                  : privateView.role.id === "slayer"
                    ? "Use Slayer ability (optional)"
                    : "Claim Slayer (optional)"}
              </summary>
              <p className={text.subtitle}>
                {cannibalAbilityActions
                  ? "Your shot is announced to the table. If your ability works and you choose the Demon, they die."
                  : privateView.role.id === "slayer"
                    ? privateView.role.ability
                    : "Anyone can claim Slayer during the day. Your shot is announced to the table; only a real Slayer can kill."}
              </p>
              <div className={styles.action}>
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
            <section className={role.section}>
              <h3 className={role.title}>Information received</h3>
              <ul className={role.information}>
                {[...privateView.information].reverse().map((info, index) => (
                  <li key={index + "-" + info}>
                    <PrivateInformation value={info} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Button
            type="button"
            variant="secondary"
            fullWidth
            className={styles.action}
            onClick={onHide}
          >
            Hide my role
          </Button>
        </>
      )}
    </section>
  );
}
