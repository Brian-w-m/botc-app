import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Avatar } from "@/domain/game/avatar";
import { useCopyInviteLink } from "@/hooks/useCopyInviteLink";
import { useRoomRealtime } from "@/hooks/useRoomRealtime";
import { forgetPlayerSession } from "@/lib/rooms/client-session";
import { createCommandId } from "@/lib/rooms/command-id";
import { roomRequest } from "@/lib/rooms/room-request";

export type LobbyPlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_ready: boolean;
  is_bot: boolean;
  avatar?: Avatar | null;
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
  const router = useRouter();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [error, setError] = useState("");
  const { copied, copyInviteLink: copyCode } = useCopyInviteLink(
    code,
    setError,
  );
  const [selectedRulesetId, setSelectedRulesetId] = useState("");
  const [readyBusy, setReadyBusy] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [seatingBusy, setSeatingBusy] = useState(false);
  const [seatingAnnouncement, setSeatingAnnouncement] = useState("");
  const [randomizeSeating, setRandomizeSeating] = useState(false);

  useEffect(() => {
    if (!code) return;
    setRandomizeSeating(
      window.sessionStorage.getItem(`randomize-seating:${code}`) === "true",
    );
  }, [code]);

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
  const gameInProgress = Boolean(
    lobby?.game && lobby.game.phase !== "finished",
  );

  useEffect(() => {
    if (gameInProgress) router.replace(`/room/${code}/play`);
  }, [code, gameInProgress, router]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(
      () => void refresh(),
      realtimeLive ? 15_000 : 2500,
    );
    return () => window.clearInterval(timer);
  }, [realtimeLive, refresh, token]);

  async function toggleReady() {
    const current = lobby?.players.find(
      (player) => player.id === lobby.currentPlayerId,
    );
    if (!current) return;
    setReadyBusy(true);
    setError("");
    try {
      const response = await roomRequest(code, token, "/ready", {
        method: "PATCH",
        body: { ready: !current.is_ready },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to update your status.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update your status.",
      );
    } finally {
      setReadyBusy(false);
    }
  }

  async function saveAvatar(avatar: Avatar) {
    setIsSavingAvatar(true);
    setError("");
    try {
      const response = await roomRequest(code, token, "/avatar", {
        method: "PATCH",
        body: avatar,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to save your villager.");
      setLobby(result.lobby);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save your villager.",
      );
      return false;
    } finally {
      setIsSavingAvatar(false);
    }
  }

  async function selectRuleset(rulesetId: string) {
    const previousRulesetId = selectedRulesetId;
    setSelectedRulesetId(rulesetId);
    setScriptBusy(true);
    setError("");
    try {
      const response = await roomRequest(code, token, "/ruleset", {
        method: "PATCH",
        body: { rulesetId },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to save the script choice.");
      if (result.lobby) {
        setLobby(result.lobby);
        setSelectedRulesetId(result.lobby.rulesetId ?? rulesetId);
      } else {
        await refresh();
      }
    } catch (cause) {
      setSelectedRulesetId(previousRulesetId);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save the script choice.",
      );
    } finally {
      setScriptBusy(false);
    }
  }

  async function leaveRoom() {
    setLeaveBusy(true);
    setError("");
    try {
      const response = await roomRequest(code, token, "/session", {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to leave the room.");
      const displayName =
        lobby?.players.find((player) => player.id === lobby.currentPlayerId)
          ?.display_name ?? "";
      forgetPlayerSession(code, displayName);
      setToken("");
      setLobby(null);
      setLoading(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to leave the room.",
      );
    } finally {
      setLeaveBusy(false);
    }
  }

  async function startGame() {
    setStartBusy(true);
    setError("");
    try {
      const endpoint = lobby?.game?.phase === "finished" ? "restart" : "start";
      const body: {
        commandId: string;
        rulesetId: string;
        randomizeSeating: boolean;
      } = {
        commandId: createCommandId(),
        rulesetId: selectedRulesetId,
        randomizeSeating,
      };
      const response = await roomRequest(code, token, `/game/${endpoint}`, {
        method: "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to start the game.");
      router.replace(`/room/${code}/play`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to start the game.",
      );
    } finally {
      setStartBusy(false);
    }
  }

  async function manageBot(
    operation: "add" | "remove" | "kick",
    playerId?: string,
  ) {
    setBotBusy(true);
    setError("");
    try {
      const response = await roomRequest(code, token, "/bots", {
        method: "POST",
        body:
          operation === "add"
            ? { operation }
            : operation === "remove"
              ? { operation, botPlayerId: playerId }
              : { operation, playerId },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to update bot seats.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update bot seats.",
      );
    } finally {
      setBotBusy(false);
    }
  }

  async function movePlayer(playerId: string, targetIndex: number) {
    if (
      !lobby ||
      !me?.is_host ||
      (lobby.game && lobby.game.phase !== "finished") ||
      seatingBusy ||
      startBusy ||
      botBusy
    )
      return;
    const fromIndex = lobby.players.findIndex(
      (player) => player.id === playerId,
    );
    if (
      fromIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= lobby.players.length ||
      fromIndex === targetIndex
    )
      return;

    const nextPlayers = [...lobby.players];
    const [movedPlayer] = nextPlayers.splice(fromIndex, 1);
    nextPlayers.splice(targetIndex, 0, movedPlayer);
    setSeatingBusy(true);
    setSeatingAnnouncement("");
    setLobby({ ...lobby, players: nextPlayers });
    try {
      const response = await roomRequest(code, token, "/seating", {
        method: "PATCH",
        body: {
          playerIds: nextPlayers.map((player) => player.id),
        },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to change the seating order.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
      setSeatingAnnouncement(
        `${movedPlayer.display_name} moved to seat ${targetIndex + 1}.`,
      );
    } catch (cause) {
      setLobby(lobby);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to change the seating order.",
      );
    } finally {
      setSeatingBusy(false);
    }
  }

  function toggleRandomizeSeating() {
    const next = !randomizeSeating;
    setRandomizeSeating(next);
    window.sessionStorage.setItem(`randomize-seating:${code}`, String(next));
  }

  const me = lobby?.players.find(
    (player) => player.id === lobby.currentPlayerId,
  );

  return {
    lobby,
    me,
    error,
    refresh,
    copied,
    copyCode,
    readyBusy,
    toggleReady,
    isSavingAvatar,
    saveAvatar,
    selectedRulesetId,
    scriptBusy,
    selectRuleset,
    startBusy,
    startGame,
    botBusy,
    manageBot,
    randomizeSeating,
    toggleRandomizeSeating,
    seatingBusy,
    seatingAnnouncement,
    movePlayer,
    leaveBusy,
    leaveRoom,
  };
}
