"use client";

import React, { useId, useState } from "react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";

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
  const direct = actions.filter((action) => targetId(action) === null);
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
  const selected = targeted.find(
    (action) =>
      targetId(action) === validFirst &&
      (!needsSecond || action.command.secondTargetPlayerId === validSecond),
  );

  return (
    <div className="stack">
      {targeted.length > 0 && (
        <div>
          <label className="field-label" htmlFor={fieldId + "-target"}>
            {label}
          </label>
          <select
            className="field"
            id={fieldId + "-target"}
            value={validFirst}
            onChange={(event) => {
              setFirst(event.target.value);
              setSecond("");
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
            <div className="field-group">
              <label className="field-label" htmlFor={fieldId + "-second"}>
                Second player
              </label>
              <select
                className="field"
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
            </div>
          )}
          {selected && (
            <p className="field-help" style={{ marginTop: 12 }}>
              Selected: {playerName(validFirst)}
              {needsSecond ? ` and ${playerName(validSecond)}` : ""}
            </p>
          )}
          {selected && validFirst === selfId && selfTargetWarning && (
            <p className="alert" role="status" style={{ marginTop: 10 }}>
              {selfTargetWarning}
            </p>
          )}
          <button
            className="btn btn--full"
            style={{ marginTop: 16 }}
            disabled={busy || !selected}
            onClick={() => selected && onAction(selected)}
          >
            {selected
              ? needsSecond
                ? "Confirm both choices"
                : "Confirm choice"
              : "Choose a player"}
          </button>
        </div>
      )}
      {direct.map((action) => (
        <button
          className="btn btn--secondary btn--full"
          key={action.id}
          disabled={busy}
          onClick={() => onAction(action)}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
