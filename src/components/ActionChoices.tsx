"use client";

import { useState } from "react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";

type Action = PlayerPrivateView["actions"][number];

export default function ActionChoices({
  actions,
  players,
  onAction,
  busy,
  label,
}: {
  actions: Action[];
  players: PublicGameView["players"];
  onAction: (action: Action) => void;
  busy: boolean;
  label: string;
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  if (!actions.length) return null;

  const playerName = (id: string) => {
    const player = players.find((item) => item.id === id);
    return player ? player.displayName + (player.alive ? "" : " · dead") : "Player";
  };
  const targeted = actions.filter(
    (action) => typeof action.command.targetPlayerId === "string",
  );
  const direct = actions.filter(
    (action) => typeof action.command.targetPlayerId !== "string",
  );
  const firstIds = [...new Set(targeted.map((action) => String(action.command.targetPlayerId)))];
  const needsSecond = targeted.some(
    (action) => typeof action.command.secondTargetPlayerId === "string",
  );
  const validFirst = firstIds.includes(first) ? first : "";
  const secondIds = [
    ...new Set(
      targeted
        .filter((action) => action.command.targetPlayerId === validFirst)
        .map((action) => action.command.secondTargetPlayerId)
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  const validSecond = secondIds.includes(second) ? second : "";
  const selected = targeted.find(
    (action) =>
      action.command.targetPlayerId === validFirst &&
      (!needsSecond || action.command.secondTargetPlayerId === validSecond),
  );

  return (
    <div className="stack">
      {targeted.length > 0 && (
        <div>
          <label className="field-label" htmlFor={label + "-target"}>{label}</label>
          <select
            className="field"
            id={label + "-target"}
            value={validFirst}
            onChange={(event) => {
              setFirst(event.target.value);
              setSecond("");
            }}
          >
            <option value="">Choose a player</option>
            {firstIds.map((id) => <option key={id} value={id}>{playerName(id)}</option>)}
          </select>
          {needsSecond && (
            <div className="field-group">
              <label className="field-label" htmlFor={label + "-second"}>Second player</label>
              <select className="field" id={label + "-second"} value={validSecond}
                onChange={(event) => setSecond(event.target.value)} disabled={!validFirst}>
                <option value="">Choose a second player</option>
                {secondIds.map((id) => <option key={id} value={id}>{playerName(id)}</option>)}
              </select>
            </div>
          )}
          <button className="btn btn--full" style={{ marginTop: 16 }}
            disabled={busy || !selected} onClick={() => selected && onAction(selected)}>
            {selected?.label ?? "Confirm choice"}
          </button>
        </div>
      )}
      {direct.map((action) => (
        <button className="btn btn--secondary btn--full" key={action.id}
          disabled={busy} onClick={() => onAction(action)}>{action.label}</button>
      ))}
    </div>
  );
}
