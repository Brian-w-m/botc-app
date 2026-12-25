"use client";

import { useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import SeatMenu from "@/components/lobby/SeatMenu";

export type LobbyPlayerListPlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_ready: boolean;
  is_bot: boolean;
};

type Props = {
  players: LobbyPlayerListPlayer[];
  currentPlayerId: string;
  canReorder: boolean;
  canRemovePlayers: boolean;
  busy: boolean;
  onMove: (playerId: string, targetIndex: number) => void;
  onRemoveBot: (playerId: string) => void;
};

export default function LobbyPlayerList({
  players,
  currentPlayerId,
  canReorder,
  canRemovePlayers,
  busy,
  onMove,
  onRemoveBot,
}: Props) {
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const touchDraggedPlayerId = useRef<string | null>(null);

  return (
    <ul className="list">
      {players.map((player, index) => (
        <li
          data-player-id={player.id}
          className={
            "list-row player-row" +
            (draggedPlayerId === player.id ? " list-row--dragging" : "")
          }
          key={player.id}
          onDragOver={(event) => {
            if (!canReorder || busy) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
          }}
          onDrop={(event) => {
            event.preventDefault();
            const draggedId =
              event.dataTransfer.getData("text/plain") || draggedPlayerId;
            if (canReorder && !busy && draggedId) onMove(draggedId, index);
            setDraggedPlayerId(null);
          }}
          onDragEnd={() => setDraggedPlayerId(null)}
        >
          <div className="player-row__identity">
            {canReorder && (
              <span
                className="seat-drag-handle"
                aria-hidden="true"
                draggable={!busy}
                onPointerDown={(event) => {
                  if (busy || event.pointerType === "mouse") return;
                  event.preventDefault();
                  touchDraggedPlayerId.current = player.id;
                  setDraggedPlayerId(player.id);
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={(event) => {
                  if (touchDraggedPlayerId.current !== player.id) return;
                  const target = document
                    .elementFromPoint(event.clientX, event.clientY)
                    ?.closest<HTMLLIElement>("li[data-player-id]");
                  const targetPlayerId = target?.dataset.playerId;
                  const targetIndex = players.findIndex(
                    ({ id }) => id === targetPlayerId,
                  );
                  if (targetIndex >= 0) onMove(player.id, targetIndex);
                  touchDraggedPlayerId.current = null;
                  setDraggedPlayerId(null);
                }}
                onPointerCancel={() => {
                  touchDraggedPlayerId.current = null;
                  setDraggedPlayerId(null);
                }}
                onDragStart={(event) => {
                  setDraggedPlayerId(player.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", player.id);
                  const row = event.currentTarget.closest("li");
                  if (row) {
                    const bounds = row.getBoundingClientRect();
                    event.dataTransfer.setDragImage(
                      row,
                      event.clientX - bounds.left,
                      event.clientY - bounds.top,
                    );
                  }
                }}
              >
                <GripVertical size={18} />
              </span>
            )}
            <span className="player-row__name">{player.display_name}</span>
            <span className="player-row__meta">
              {[
                player.id === currentPlayerId && "You",
                player.is_host && "Host",
                player.is_bot && "Bot",
                !player.is_bot && !player.is_ready && "Waiting",
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          {(canReorder || canRemovePlayers) && (
            <SeatMenu
              playerName={player.display_name}
              busy={busy}
              canMoveUp={canReorder && index > 0}
              canMoveDown={canReorder && index < players.length - 1}
              canRemove={
                player.is_bot ||
                (canRemovePlayers &&
                  player.id !== currentPlayerId &&
                  !player.is_host)
              }
              onMoveUp={() => onMove(player.id, index - 1)}
              onMoveDown={() => onMove(player.id, index + 1)}
              onRemove={() => onRemoveBot(player.id)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
