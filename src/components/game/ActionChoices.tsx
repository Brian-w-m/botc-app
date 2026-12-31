"use client";

import { useId, useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Feedback } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import field from "@/components/ui/FormField.module.css";
import flow from "@/components/layout/Flow.module.css";
import styles from "./ActionChoices.module.css";

type Action = PlayerPrivateView["actions"][number];

export default function ActionChoices({
  actions,
  players,
  onAction,
  busy,
  label,
  selfId,
  selfTargetWarning,
}: {
  actions: Action[];
  players: PublicGameView["players"];
  onAction: (action: Action) => void;
  busy: boolean;
  label: string;
  selfId?: string;
  selfTargetWarning?: string;
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [characterId, setCharacterId] = useState("");
  const fieldId = useId();
  if (!actions.length) return null;

  const playerName = (id: string) => {
    const player = players.find((item) => item.id === id);
    return player
      ? player.displayName + (player.alive ? "" : " · dead")
      : "Player";
  };
  const targetId = (action: Action) =>
    typeof action.command.targetPlayerId === "string"
      ? action.command.targetPlayerId
      : typeof action.command.nomineeId === "string"
        ? action.command.nomineeId
        : null;
  const targeted = actions.filter((action) => targetId(action) !== null);
  const isCharacterChoice = (action: Action) =>
    typeof action.command.characterId === "string" &&
    Boolean(action.characterName);
  const direct = actions.filter(
    (action) => targetId(action) === null && !isCharacterChoice(action),
  );
  const firstIds = [
    ...new Set(targeted.map((action) => targetId(action) as string)),
  ];
  const needsSecond = targeted.some(
    (action) => typeof action.command.secondTargetPlayerId === "string",
  );
  const validFirst = firstIds.includes(first) ? first : "";
  const secondIds = [
    ...new Set(
      targeted
        .filter((action) => targetId(action) === validFirst)
        .map((action) => action.command.secondTargetPlayerId)
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  const validSecond = secondIds.includes(second) ? second : "";
  const characterActions = actions.filter(
    (action) =>
      isCharacterChoice(action) &&
      (targetId(action) === null || targetId(action) === validFirst),
  );
  const characterAction = characterActions.find(
    (action) => action.command.characterId === characterId,
  );
  const characterPicker = characterActions.length > 0 && (
    <FormField
      id={fieldId + "-character"}
      label="Character"
      className={targeted.length ? styles.followup : undefined}
    >
      <select
        className={field.control}
        id={fieldId + "-character"}
        value={characterAction ? characterId : ""}
        onChange={(event) => setCharacterId(event.target.value)}
      >
        <option value="">Choose a character</option>
        {characterActions.map((action) => (
          <option key={action.id} value={String(action.command.characterId)}>
            {action.characterName}
          </option>
        ))}
      </select>
    </FormField>
  );
  const selected = targeted.find(
    (action) =>
      targetId(action) === validFirst &&
      (!needsSecond || action.command.secondTargetPlayerId === validSecond) &&
      (!isCharacterChoice(action) || action === characterAction),
  );

  return (
    <div className={flow.stack}>
      {targeted.length > 0 && (
        <div>
          <label className={field.label} htmlFor={fieldId + "-target"}>
            {label}
          </label>
          <select
            className={field.control}
            id={fieldId + "-target"}
            value={validFirst}
            onChange={(event) => {
              setFirst(event.target.value);
              setSecond("");
              setCharacterId("");
            }}
          >
            <option value="">Choose a player</option>
            {firstIds.map((id) => (
              <option key={id} value={id}>
                {playerName(id)}
              </option>
            ))}
          </select>
          {needsSecond && (
            <FormField
              id={fieldId + "-second"}
              label="Second player"
              className={styles.followup}
            >
              <select
                className={field.control}
                id={fieldId + "-second"}
                value={validSecond}
                onChange={(event) => setSecond(event.target.value)}
                disabled={!validFirst}
              >
                <option value="">Choose a second player</option>
                {secondIds.map((id) => (
                  <option key={id} value={id}>
                    {playerName(id)}
                  </option>
                ))}
              </select>
            </FormField>
          )}
          {characterPicker}
          {selected && validFirst === selfId && selfTargetWarning && (
            <Feedback className={styles.warning} role="status">
              {selfTargetWarning}
            </Feedback>
          )}
          <Button
            fullWidth
            className={styles.confirm}
            disabled={busy || !selected}
            onClick={() => selected && onAction(selected)}
          >
            {needsSecond ? "Confirm both choices" : "Confirm choice"}
          </Button>
        </div>
      )}
      {!targeted.length && characterPicker}
      {!targeted.length && characterActions.length > 0 && (
        <Button
          fullWidth
          disabled={busy || !characterAction}
          onClick={() => characterAction && onAction(characterAction)}
        >
          Confirm character
        </Button>
      )}
      {direct.map((action) => (
        <Button
          variant="secondary"
          fullWidth
          key={action.id}
          disabled={busy}
          onClick={() => onAction(action)}
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
}
