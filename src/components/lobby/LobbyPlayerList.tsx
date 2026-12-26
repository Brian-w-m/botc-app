"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";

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

type Drag = {
  playerId: string;
  startY: number;
  rowHeight: number;
  offset: number;
  targetIndex: number;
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
  const [drag, setDrag] = useState<Drag | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const draggedIndex = canReorder
    ? players.findIndex(({ id }) => id === drag?.playerId)
    : -1;

  function getRowIndexAt(clientY: number) {
    const list = listRef.current;
    if (!list) return -1;
    const rows = [...list.children] as HTMLElement[];
    const y =
      clientY - list.getBoundingClientRect().top + (rows[0]?.offsetTop ?? 0);
    return Math.max(
      0,
      rows.findLastIndex((row) => row.offsetTop <= y),
    );
  }

  function getDragOffset(index: number) {
    if (!drag || draggedIndex < 0) return 0;
    if (index === draggedIndex) return drag.offset;
    if (index > draggedIndex && index <= drag.targetIndex)
      return -drag.rowHeight;
    if (index < draggedIndex && index >= drag.targetIndex)
      return drag.rowHeight;
    return 0;
  }

  return (
    <ul
      className={"list" + (draggedIndex >= 0 ? " list--reordering" : "")}
      ref={listRef}
    >
      {players.map((player, index) => (
        <li
          className={
            "list-row player-row" +
            (index === draggedIndex ? " list-row--dragging" : "")
          }
          style={
            draggedIndex >= 0
              ? { transform: `translateY(${getDragOffset(index)}px)` }
              : undefined
          }
          key={player.id}
        >
          <div className="player-row__identity">
            {canReorder && (
              <span
                className="seat-drag-handle"
                aria-hidden="true"
                onPointerDown={(event) => {
                  if (busy || drag || event.button !== 0) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDrag({
                    playerId: player.id,
                    startY: event.pageY,
                    rowHeight:
                      event.currentTarget.closest("li")?.offsetHeight ?? 0,
                    offset: 0,
                    targetIndex: index,
                  });
                }}
                onPointerMove={(event) => {
                  if (drag?.playerId !== player.id) return;
                  setDrag({
                    ...drag,
                    offset: event.pageY - drag.startY,
                    targetIndex: getRowIndexAt(event.clientY),
                  });
                }}
                onPointerUp={(event) => {
                  if (drag?.playerId !== player.id) return;
                  if (!busy) onMove(player.id, getRowIndexAt(event.clientY));
                  setDrag(null);
                }}
                onLostPointerCapture={() => setDrag(null)}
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
            <div className="player-row__actions">
              {canReorder && (
                <>
                  <button
                    type="button"
                    aria-label={`Move ${player.display_name} up`}
                    disabled={index === 0}
                    onClick={() => onMove(player.id, index - 1)}
                  >
                    <ChevronUp size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${player.display_name} down`}
                    disabled={index === players.length - 1}
                    onClick={() => onMove(player.id, index + 1)}
                  >
                    <ChevronDown size={18} />
                  </button>
                </>
              )}
              {player.is_bot ||
              (canRemovePlayers &&
                player.id !== currentPlayerId &&
                !player.is_host) ? (
                <button
                  type="button"
                  aria-label={`Remove ${player.display_name}`}
                  onClick={() => {
                    if (busy) return;
                    if (
                      player.is_bot ||
                      window.confirm(`Remove ${player.display_name}?`)
                    )
                      onRemoveBot(player.id);
                  }}
                >
                  <X size={18} />
                </button>
              ) : (
                <span className="player-row__remove-spacer" />
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
