"use client";

import { useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import SeatMenu from "@/components/lobby/SeatMenu";
import list from "@/components/ui/List.module.css";
import styles from "./LobbyPlayerList.module.css";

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
      className={classNames(list.list, draggedIndex >= 0 && styles.reordering)}
      ref={listRef}
    >
      {players.map((player, index) => (
        <li
          className={classNames(
            styles.seat,
            index === draggedIndex && styles.dragging,
          )}
          style={
            draggedIndex >= 0
              ? { transform: `translateY(${getDragOffset(index)}px)` }
              : undefined
          }
          key={player.id}
        >
          <div className={styles.identity}>
            {canReorder && (
              <span
                className={styles.handle}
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
            <span className={styles.name}>{player.display_name}</span>
            <span className={styles.meta}>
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
