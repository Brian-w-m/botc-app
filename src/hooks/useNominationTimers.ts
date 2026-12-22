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

export function useNominationTimers({
  code,
  token,
  gameRead,
  gameReadRef,
  refresh,
  settleCommand,
  setError,
}: Options) {
  const autoOpenPending = useRef(false);
  const nominationAdvancePending = useRef<string | null>(null);
  const discussionDeadline =
    gameRead?.game?.publicState.discussionEndsAt ?? null;
  const nominationDeadline =
    gameRead?.game?.publicState.nominationEndsAt ?? null;

  useEffect(() => {
    if (
      gameRead?.game?.phase !== "day" ||
      gameRead.game.publicState.dayStage !== "discussion"
    )
      autoOpenPending.current = false;
  }, [
    discussionDeadline,
    gameRead?.game?.phase,
    gameRead?.game?.publicState.dayStage,
  ]);

  useEffect(() => {
    const game = gameRead?.game;
    if (
      !game ||
      game.phase !== "day" ||
      game.publicState.dayStage !== "discussion" ||
      !discussionDeadline ||
      Date.now() < discussionDeadline ||
      autoOpenPending.current
    )
      return;
    autoOpenPending.current = true;
    void roomRequest(code, token, "/game/commands", {
      method: "POST",
      body: {
        commandId: createCommandId(),
        expectedVersion: game.version,
        command: { type: "OPEN_NOMINATIONS" },
      },
    })
      .then(async (response) => {
        if (!response.ok) {
          autoOpenPending.current = false;
          await refresh();
          return;
        }
        await settleCommand(await response.json());
      })
      .catch(() => {
        autoOpenPending.current = false;
        setError(
          "The nomination timer ended, but nominations could not open. Retrying…",
        );
      });
  }, [
    code,
    discussionDeadline,
    gameRead?.game,
    refresh,
    setError,
    settleCommand,
    token,
  ]);

  useEffect(() => {
    const game = gameRead?.game;
    const nomination = game?.publicState.currentNomination;
    const stage = game?.publicState.nominationStage;
    if (
      !game ||
      !token ||
      !code ||
      !nomination ||
      stage !== "vote-countdown" ||
      !nominationDeadline
    )
      return;
    const requestKey = `${game.id}:${nomination.nomineeId}:${stage}:${nominationDeadline}`;
    const timer = window.setInterval(() => {
      if (
        Date.now() < nominationDeadline ||
        nominationAdvancePending.current === requestKey
      )
        return;
      const latest = gameReadRef.current;
      if (
        !latest?.game ||
        latest.game.id !== game.id ||
        latest.game.publicState.currentNomination?.nomineeId !==
          nomination.nomineeId ||
        latest.game.publicState.nominationStage !== "vote-countdown"
      )
        return;
      nominationAdvancePending.current = requestKey;
      void roomRequest(code, token, "/game/commands", {
        method: "POST",
        body: {
          commandId: createCommandId(),
          expectedVersion: latest.game.version,
          command: {
            type: "ADVANCE_NOMINATION",
            nomineeId: nomination.nomineeId,
            stage,
          },
        },
      })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok && !result.superseded)
            setError(
              "The vote countdown could not advance. Refreshing the game…",
            );
          await settleCommand(result);
        })
        .catch(() =>
          setError("The vote countdown could not advance. Retrying…"),
        )
        .finally(() => {
          window.setTimeout(() => {
            if (nominationAdvancePending.current === requestKey)
              nominationAdvancePending.current = null;
          }, 500);
        });
    }, 100);
    return () => window.clearInterval(timer);
  }, [
    code,
    gameRead?.game,
    gameReadRef,
    nominationDeadline,
    setError,
    settleCommand,
    token,
  ]);
}
