import { useEffect, useRef, type RefObject } from "react";
import type { GameRead } from "@/hooks/useGame";
import { createCommandId } from "@/lib/rooms/command-id";
import { roomRequest } from "@/lib/rooms/room-request";

type Options = {
  code: string;
  token: string;
  gameRead: GameRead | null;
  gameReadRef: RefObject<GameRead | null>;
  refresh: () => Promise<GameRead | null>;
  settleCommand: (result: {
    version?: unknown;
    snapshot?: GameRead;
  }) => Promise<GameRead | null>;
  setError: (error: string) => void;
};

export function useVoteSweep({
  code,
  token,
  gameRead,
  gameReadRef,
  refresh,
  settleCommand,
  setError,
}: Options) {
  const voteAdvancePending = useRef<string | null>(null);
  const voteTurnDeadline = gameRead?.game?.publicState.voteTurnEndsAt ?? null;

  useEffect(() => {
    const game = gameRead?.game;
    const nomination = game?.publicState.currentNomination;
    const voter = game?.publicState.currentVoter;
    if (!game || !token || !code || !nomination || !voter || !voteTurnDeadline)
      return;

    const requestKey = `${game.id}:${nomination.nomineeId}:${voter.playerId}:${voteTurnDeadline}`;
    const timer = window.setInterval(() => {
      if (
        Date.now() < voteTurnDeadline ||
        voteAdvancePending.current === requestKey
      )
        return;
      const latest = gameReadRef.current;
      if (
        !latest?.game ||
        latest.game.id !== game.id ||
        latest.game.publicState.currentNomination?.nomineeId !==
          nomination.nomineeId ||
        latest.game.publicState.currentVoter?.playerId !== voter.playerId
      )
        return;

      voteAdvancePending.current = requestKey;
      void roomRequest(code, token, "/game/commands", {
        method: "POST",
        body: {
          commandId: createCommandId(),
          expectedVersion: latest.game.version,
          // Name the seat so the server can ignore repeats from other clients.
          command: {
            type: "ADVANCE_VOTE",
            nomineeId: nomination.nomineeId,
            playerId: voter.playerId,
          },
        },
      })
        .then(async (response) => {
          if (!response.ok) {
            await refresh();
            return;
          }
          await settleCommand(await response.json());
        })
        .catch(() => setError("The vote sweep could not advance. Retrying…"))
        .finally(() => {
          if (voteAdvancePending.current === requestKey)
            voteAdvancePending.current = null;
        });
    }, 100);

    return () => window.clearInterval(timer);
  }, [
    code,
    gameRead?.game,
    gameReadRef,
    refresh,
    setError,
    settleCommand,
    token,
    voteTurnDeadline,
  ]);
}
