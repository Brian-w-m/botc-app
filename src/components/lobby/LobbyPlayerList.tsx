"use client";

import { useRef, useState } from "react";
import { Bot, ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";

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
  announcement: string;
  onMove: (playerId: string, targetIndex: number) => void;
  onRemoveBot: (playerId: string) => void;
};

export default function LobbyPlayerList({
  players,
  currentPlayerId,
  canReorder,
  canRemovePlayers,
  busy,
  announcement,
  onMove,
  onRemoveBot,
}: Props) {
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const touchDraggedPlayerId = useRef<string | null>(null);

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <ul className="list" style={{ marginTop: 12 }}>
        {players.map((player, index) => (
          <li
            data-player-id={player.id}
            className={
              "list-row" +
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
              <span
                className={
                  "icon-frame" +
                  (player.id === currentPlayerId ? " icon-frame--self" : "")
                }
                aria-hidden="true"
              >
                {player.is_bot ? (
                  <Bot size={23} />
                ) : (
                  player.display_name.slice(0, 1).toUpperCase()
                )}
              </span>
              <div className="list-row__main">
                <span className="list-row__name">{player.display_name}</span>
                {(player.is_bot || player.is_host) && (
                  <span className="muted small">
                    {player.is_bot ? "Bot" : "Host"}
                  </span>
                )}
              </div>
            </div>
            <div
              className={
                "player-row__actions" +
                (canReorder ? " player-row__actions--reorderable" : "")
              }
            >
              <span
                className={
                  "status player-row__ready " +
                  (player.is_ready ? "status--accent" : "")
                }
              >
                {player.is_ready ? "Ready" : "Waiting"}
              </span>
              {(canReorder || canRemovePlayers) && (
                <>
                  {canReorder && (
                    <span className="seat-order-buttons">
                      <button
                        type="button"
                        onClick={(event) => {
                          onMove(player.id, index - 1);
                          if (event.detail > 0) event.currentTarget.blur();
                        }}
                        disabled={index === 0 || busy}
                        className="btn btn--secondary btn--small"
                        aria-label={`Move ${player.display_name} up from seat ${index + 1}`}
                      >
                        <ChevronUp size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          onMove(player.id, index + 1);
                          if (event.detail > 0) event.currentTarget.blur();
                        }}
                        disabled={index === players.length - 1 || busy}
                        className="btn btn--secondary btn--small"
                        aria-label={`Move ${player.display_name} down from seat ${index + 1}`}
                      >
                        <ChevronDown size={18} />
                      </button>
                    </span>
                  )}
                  {player.is_bot ||
                  (canRemovePlayers &&
                    player.id !== currentPlayerId &&
                    !player.is_host) ? (
                    <button
                      onClick={() => onRemoveBot(player.id)}
                      disabled={busy}
                      className="btn btn--secondary btn--small"
                      aria-label={`${player.is_bot ? "Remove" : "Kick"} ${player.display_name}`}
                    >
                      <X size={18} />
                    </button>
                  ) : (
                    <span
                      className="player-row__remove-spacer"
                      aria-hidden="true"
                    />
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
