import { useState } from "react";
import type { GameCommand, PlayerPrivateView } from "@/domain/game/types";
import type { GameRead } from "@/hooks/useGame";
import { createCommandId } from "@/lib/rooms/command-id";
import { roomRequest } from "@/lib/rooms/room-request";

type Action = NonNullable<PlayerPrivateView["actions"]>[number];

type Options = {
  code: string;
  token: string;
  gameRead: GameRead | null;
  refresh: (minimumVersion?: number) => Promise<GameRead | null>;
  settleCommand: (result: {
    version?: unknown;
    snapshot?: GameRead;
  }) => Promise<GameRead | null>;
  setError: (error: string) => void;
  showNewInformation: (count: number) => void;
};

export function useGameActions({
  code,
  token,
  gameRead,
  refresh,
  settleCommand,
  setError,
  showNewInformation,
}: Options) {
  const [actionId, setActionId] = useState("");
  const [nominationError, setNominationError] = useState("");

  async function sendAction(action: Action) {
    const game = gameRead?.game;
    if (!game) return;
    setActionId(action.id);
    setError("");
    setNominationError("");
    const commandId = createCommandId();
    let expectedVersion = game.version;
    try {
      for (let attempt = 0; attempt < 6; attempt++) {
        const response = await roomRequest(code, token, "/game/commands", {
          method: "POST",
          body: {
            commandId,
            expectedVersion,
            command: action.command satisfies GameCommand,
          },
        });
        const result = await response.json();
        if (
          response.status === 409 &&
          typeof result.currentVersion === "number"
        ) {
          const latest = await refresh(result.currentVersion);
          const available = latest?.privateState?.actions.some(
            (candidate) =>
              JSON.stringify(candidate.command) ===
              JSON.stringify(action.command),
          );
          const sameVote =
            action.command.type !== "VOTE" ||
            latest?.game?.publicState.currentNomination?.nomineeId ===
              game.publicState.currentNomination?.nomineeId;
          if (!latest?.game || !available || !sameVote) {
            if (action.command.type === "VOTE") {
              throw new Error(
                sameVote
                  ? "This vote action is no longer available in the current state. Check the refreshed vote to see whether your hand was counted."
                  : "That nomination has finished. The current game state has been refreshed.",
              );
            }
            throw new Error(
              "The game changed while your action was being submitted. We refreshed the game; please check the current vote and try again if the action is still available.",
            );
          }
          expectedVersion = latest.game.version;
          await new Promise((resolve) =>
            window.setTimeout(resolve, 50 + attempt * 40),
          );
          continue;
        }
        if (!response.ok)
          throw new Error(
            result.error ?? "That action could not be submitted.",
          );
        const responseSnapshot = result.snapshot as GameRead | undefined;
        const responseInformationCount =
          responseSnapshot?.privateState?.information.length ?? 0;
        showNewInformation(responseInformationCount);
        const latest = await settleCommand(result);
        const informationCount = latest?.privateState?.information.length ?? 0;
        if (!responseSnapshot) showNewInformation(informationCount);
        return;
      }
      throw new Error(
        "The game is changing quickly. It has been refreshed; please try your action again.",
      );
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "That action could not be submitted.";
      if (action.command.type === "NOMINATE") setNominationError(message);
      else setError(message);
      await refresh();
    } finally {
      setActionId("");
    }
  }

  return { actionId, nominationError, sendAction };
}
