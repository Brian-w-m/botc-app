import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import { useRoomRealtime } from "@/hooks/useRoomRealtime";
import { roomRequest } from "@/lib/rooms/room-request";

export type GameRead = {
  rulesetId?: string;
  game: {
    id: string;
    roomId: string;
    rulesetId: string;
    rulesetVersion: string;
    phase: string;
    dayNumber: number;
    version: number;
    publicState: PublicGameView;
  } | null;
  privateState?: PlayerPrivateView | null;
  botActionPending?: boolean;
  isHost?: boolean;
  currentPlayerId?: string;
};

type Options = {
  code: string;
  token: string;
  setToken: (token: string) => void;
  setLoading: (loading: boolean) => void;
  setRoleVisible: (visible: boolean) => void;
};

export function useGame({
  code,
  token,
  setToken,
  setLoading,
  setRoleVisible,
}: Options) {
  const [gameRead, setGameRead] = useState<GameRead | null>(null);
  const gameReadRef = useRef<GameRead | null>(null);
  const [error, setError] = useState("");
  const pollInFlight = useRef(false);

  // Responses can arrive out of order, so keep the newest version.
  const acceptGameRead = useCallback((result: GameRead): GameRead => {
    const current = gameReadRef.current;
    const latest =
      current?.game &&
      result.game &&
      current.game.id === result.game.id &&
      current.game.version > result.game.version
        ? current
        : result;
    gameReadRef.current = latest;
    setGameRead(latest);
    return latest;
  }, []);

  const refresh = useCallback(
    async (minimumVersion = 0): Promise<GameRead | null> => {
      if (!code || !token) return null;
      try {
        let result: GameRead | null = null;
        for (let attempt = 0; attempt < 20; attempt++) {
          const response = await roomRequest(code, token, "/game", {
            cache: "no-store",
          });
          const snapshot = await response.json();
          if (response.status === 401) {
            gameReadRef.current = null;
            setGameRead(null);
            setRoleVisible(false);
            setToken("");
          }
          if (!response.ok)
            throw new Error(snapshot.error ?? "Unable to load the game.");
          result = snapshot as GameRead;
          if (!result.game || result.game.version >= minimumVersion) break;
          await new Promise((resolve) => window.setTimeout(resolve, 150));
        }
        if (!result || (result.game && result.game.version < minimumVersion)) {
          throw new Error(
            "The latest game state is not available yet. Please try again.",
          );
        }
        return acceptGameRead(result);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Unable to refresh the game",
        );
        return null;
      } finally {
        setLoading(false);
      }
    },
    [acceptGameRead, code, setLoading, setRoleVisible, setToken, token],
  );

  const settleCommand = useCallback(
    async (result: {
      version?: unknown;
      snapshot?: GameRead;
    }): Promise<GameRead | null> => {
      if (result.snapshot) {
        setError("");
        return acceptGameRead(result.snapshot);
      }
      return refresh(typeof result.version === "number" ? result.version : 0);
    },
    [acceptGameRead, refresh],
  );

  const realtimeLive = useRoomRealtime(gameRead?.game?.roomId, token, refresh);

  const pollNominationId =
    gameRead?.game?.publicState.currentNomination?.nomineeId;
  const pollNominationStage = gameRead?.game?.publicState.nominationStage;

  useEffect(() => {
    if (!token) return;
    void refresh();
    // Each vote seat lasts three seconds, so poll faster while voting.
    const voting = pollNominationStage === "voting";
    const pollInterval = realtimeLive
      ? voting
        ? 1500
        : 10_000
      : voting
        ? 400
        : pollNominationId
          ? 2000
          : 2500;
    const timer = window.setInterval(() => {
      if (pollInFlight.current) return;
      pollInFlight.current = true;
      void refresh().finally(() => {
        pollInFlight.current = false;
      });
    }, pollInterval);
    return () => window.clearInterval(timer);
  }, [pollNominationId, pollNominationStage, realtimeLive, refresh, token]);

  return { gameRead, gameReadRef, error, setError, refresh, settleCommand };
}
