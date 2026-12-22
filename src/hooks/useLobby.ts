import { useCallback, useEffect, useState } from "react";
import { useRoomRealtime } from "@/hooks/useRoomRealtime";
import { roomRequest } from "@/lib/rooms/room-request";

export type LobbyPlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_ready: boolean;
  is_bot: boolean;
};

export type Lobby = {
  room: { id: string; code: string; status: string; ruleset_id?: string };
  players: LobbyPlayer[];
  currentPlayerId: string;
  rulesetId: string;
  availableRulesets: Array<{
    id: string;
    name: string;
    minPlayers: number;
    maxPlayers: number;
  }>;
  scriptName: string;
  rulesetAvailable: boolean;
  rulesetPlayerRange: { min: number; max: number } | null;
  game: {
    id: string;
    rulesetId: string;
    phase: string;
    dayNumber: number;
    version: number;
  } | null;
  gameHistory: Array<{
    id: number;
    gameNumber: number;
    rulesetId: string;
    rulesetVersion: string;
    dayNumber: number;
    winner: string | null;
    finishedAt: string;
    publicState: {
      endReason?: string;
      revealedRoles?: Array<{
        playerId: string;
        displayName: string;
        roleName: string;
        team: string;
      }>;
    };
  }>;
};

type Options = {
  code: string;
  token: string;
  setToken: (token: string) => void;
  setLoading: (loading: boolean) => void;
};

export function useLobby({ code, token, setToken, setLoading }: Options) {
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [error, setError] = useState("");
  const [selectedRulesetId, setSelectedRulesetId] = useState("");

  const refresh = useCallback(async () => {
    if (!code || !token) return;
    try {
      const response = await roomRequest(code, token, "", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          setToken("");
          setLobby(null);
        }
        throw new Error(result.error ?? "Unable to load the room.");
      }
      setLobby(result);
      setSelectedRulesetId(
        (current) =>
          current ||
          result.rulesetId ||
          result.game?.rulesetId ||
          result.availableRulesets?.[0]?.id ||
          "",
      );
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to refresh the room.",
      );
    } finally {
      setLoading(false);
    }
  }, [code, setLoading, setToken, token]);

  useEffect(() => {
    if (!token) return;
    void refresh();
  }, [refresh, token]);

  const realtimeLive = useRoomRealtime(lobby?.room.id, token, refresh);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(
      () => void refresh(),
      realtimeLive ? 15_000 : 2500,
    );
    return () => window.clearInterval(timer);
  }, [realtimeLive, refresh, token]);

  return {
    lobby,
    setLobby,
    error,
    setError,
    selectedRulesetId,
    setSelectedRulesetId,
    refresh,
  };
}
