"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import type {
  GameCommand,
  PlayerPrivateView,
  PublicGameView,
} from "@/domain/game/types";
import RoleSprite from "@/components/RoleSprite";
import RoundTable, { type RoundTableVote } from "@/components/RoundTable";
import PrivateRolePanel from "@/components/PrivateRolePanel";
import { getScriptOption } from "@/lib/games/script-options";
import ActionChoices from "@/components/ActionChoices";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import { formatPublicNotice } from "@/components/public-notice";
import { getActionAttention } from "@/lib/games/action-attention";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { createCommandId } from "@/lib/rooms/command-id";
import { getPlayerSession } from "@/lib/rooms/client-session";

type GameRead = {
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

type Action = NonNullable<PlayerPrivateView["actions"]>[number];

const roleAcknowledgmentKey = (gameId: string, playerId: string) =>
  `role-acknowledged:${gameId}:${playerId}`;

function PrivateInformation({ value }: { value: string }) {
  if (!value.startsWith("Grimoire: ")) return <>{value}</>;
  return (
    <>
      <span>Grimoire</span>
      <ul className="list" style={{ marginTop: 10 }}>
        {value
          .slice("Grimoire: ".length)
          .split("; ")
          .map((entry, index) => (
            <li className="list-row" key={index + entry}>
              {entry}
            </li>
          ))}
      </ul>
    </>
  );
}

function PublicNoticeItem({ notice }: { notice: string }) {
  const { action, detail } = formatPublicNotice(notice);
  return (
    <li className="event-row">
      {action && <span className="event-action">{action}</span>}
      {detail && <span className="event-detail">{detail}</span>}
    </li>
  );
}

export default function PlayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [gameRead, setGameRead] = useState<GameRead | null>(null);
  const gameReadRef = useRef<GameRead | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [clockNow, setClockNow] = useState(0);
  const autoOpenPending = useRef(false);
  const nominationAdvancePending = useRef<string | null>(null);
  const voteAdvancePending = useRef<string | null>(null);
  const lastNightVibration = useRef<string | null>(null);
  const lastVoteVibration = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [nominationError, setNominationError] = useState("");
  const [botTurnError, setBotTurnError] = useState("");
  const [realtimeLive, setRealtimeLive] = useState(false);
  const pollInFlight = useRef(false);
  const [activeView, setActiveView] = useState<"town" | "role">("town");
  const [roleVisible, setRoleVisible] = useState(false);
  const [showFinalRoles, setShowFinalRoles] = useState(false);
  const [acknowledgedInfoCount, setAcknowledgedInfoCount] = useState(0);
  const [acknowledgedRoleKey, setAcknowledgedRoleKey] = useState<string | null>(
    null,
  );
  const [checkedRoleKey, setCheckedRoleKey] = useState<string | null>(null);

  useEffect(() => {
    const hideWhenBackgrounded = () => {
      if (document.hidden) setRoleVisible(false);
    };
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    const hideOnBlur = () => setRoleVisible(false);
    window.addEventListener("blur", hideOnBlur);
    return () => {
      document.removeEventListener("visibilitychange", hideWhenBackgrounded);
      window.removeEventListener("blur", hideOnBlur);
    };
  }, []);

  useEffect(() => {
    if (!roleVisible || activeView !== "role") return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setRoleVisible(false), 60_000);
    };
    reset();
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    document.addEventListener("scroll", reset, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
      document.removeEventListener("scroll", reset, true);
    };
  }, [activeView, roleVisible]);

  useEffect(() => {
    setShowFinalRoles(false);
  }, [gameRead?.game?.id, gameRead?.game?.phase]);

  useEffect(() => {
    setRoleVisible(false);
  }, [gameRead?.game?.id]);

  const informationKey =
    gameRead?.game?.id && gameRead?.currentPlayerId
      ? `nightfall:info-seen:${gameRead.game.id}:${gameRead.currentPlayerId}`
      : "";
  useEffect(() => {
    setAcknowledgedInfoCount(
      informationKey
        ? Number(window.sessionStorage.getItem(informationKey) ?? 0) || 0
        : 0,
    );
  }, [informationKey]);

  function revealRole() {
    const count = gameRead?.privateState?.information.length ?? 0;
    if (informationKey)
      window.sessionStorage.setItem(informationKey, String(count));
    setAcknowledgedInfoCount(count);
    setRoleVisible(true);
  }

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      const savedToken = getPlayerSession(normalized);
      setToken(savedToken);
      setLoading(Boolean(savedToken));
    });
    return () => {
      active = false;
    };
  }, [params]);

  // Never let an older snapshot overwrite a newer one (responses can race).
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
          const response = await fetch(`/api/rooms/${code}/game`, {
            headers: { Authorization: `Bearer ${token}` },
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
    [acceptGameRead, code, token],
  );

  // Command responses carry the post-command view; only refetch without one.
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

  const pollNominationId =
    gameRead?.game?.publicState.currentNomination?.nomineeId;
  const pollNominationStage = gameRead?.game?.publicState.nominationStage;

  useEffect(() => {
    if (!token) return;
    void refresh();
    // A vote seat lasts three seconds. Keep the live view fresh enough that
    // players don't submit a hand change against a several-second-old snapshot.
    // Realtime pushes a signal on every change, so polling is a safety net.
    // While Realtime is connected it can be much slower.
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
      // Don't stack polls when responses are slower than the interval.
      if (pollInFlight.current) return;
      pollInFlight.current = true;
      void refresh().finally(() => {
        pollInFlight.current = false;
      });
    }, pollInterval);
    return () => window.clearInterval(timer);
  }, [pollNominationId, pollNominationStage, realtimeLive, refresh, token]);

  useEffect(() => {
    if (!token || !code || !gameRead?.isHost || !gameRead.botActionPending)
      return;
    const controller = new AbortController();
    let inFlight = false;
    const timer = window.setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await fetch(`/api/rooms/${code}/game/bots/advance`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const result = await response.json();
        if (response.status === 409 && result.stale) {
          await settleCommand(result);
          return;
        }
        if (!response.ok)
          throw new Error(result.error ?? "Could not advance the bot turn.");
        setBotTurnError("");
        if (result.advanced) await settleCommand(result);
      } catch (cause) {
        if (!controller.signal.aborted)
          setBotTurnError(
            cause instanceof Error
              ? cause.message
              : "Could not advance the bot turn.",
          );
      } finally {
        inFlight = false;
      }
    }, 1000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [
    code,
    gameRead?.botActionPending,
    gameRead?.isHost,
    settleCommand,
    token,
  ]);

  const nightGameId = gameRead?.game?.id;
  const nightDayNumber = gameRead?.game?.dayNumber;
  const nightPhase = gameRead?.game?.phase;
  const nightActionCandidates = gameRead?.privateState?.actions;
  useEffect(() => {
    const actions =
      nightActionCandidates?.filter(
        (action) => action.command.type === "NIGHT_CHOOSE",
      ) ?? [];
    if (!nightGameId || nightPhase !== "night" || actions.length === 0) return;

    const promptKey = `${nightGameId}:${nightDayNumber}:${actions
      .map((action) => action.id)
      .sort()
      .join("|")}`;
    if (lastNightVibration.current === promptKey) return;
    lastNightVibration.current = promptKey;

    // Vibration is a progressive enhancement; browsers without the API simply
    // keep using the regular private action prompt.
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([250, 120, 250]);
    }
  }, [nightDayNumber, nightGameId, nightPhase, nightActionCandidates]);

  const discussionDeadline =
    gameRead?.game?.publicState.discussionEndsAt ?? null;
  const nominationDeadline =
    gameRead?.game?.publicState.nominationEndsAt ?? null;
  const voteTurnDeadline = gameRead?.game?.publicState.voteTurnEndsAt ?? null;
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
    if (!discussionDeadline && !nominationDeadline && !voteTurnDeadline) return;
    setClockNow(Date.now());
    const timer = window.setInterval(() => setClockNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [discussionDeadline, nominationDeadline, voteTurnDeadline]);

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
    void fetch(`/api/rooms/${code}/game/commands`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        commandId: createCommandId(),
        expectedVersion: game.version,
        command: { type: "OPEN_NOMINATIONS" },
      }),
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
  }, [code, discussionDeadline, gameRead?.game, refresh, settleCommand, token]);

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
      void fetch(`/api/rooms/${code}/game/commands`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commandId: createCommandId(),
          expectedVersion: latest.game.version,
          command: {
            type: "ADVANCE_NOMINATION",
            nomineeId: nomination.nomineeId,
            stage,
          },
        }),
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
  }, [code, gameRead?.game, nominationDeadline, settleCommand, token]);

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
      void fetch(`/api/rooms/${code}/game/commands`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commandId: createCommandId(),
          expectedVersion: latest.game.version,
          // Bind this timer request to the seat it was created for. Concurrent
          // clients can then safely treat an already-passed seat as superseded.
          command: {
            type: "ADVANCE_VOTE",
            nomineeId: nomination.nomineeId,
            playerId: voter.playerId,
          },
        }),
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
  }, [code, gameRead?.game, refresh, settleCommand, token, voteTurnDeadline]);

  useEffect(() => {
    const roomId = gameRead?.game?.roomId;
    const client = getBrowserSupabaseClient();
    if (!roomId || !client || !token) return;
    const channel = client
      .channel(`room:${roomId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "room_state_changed" }, () => {
        void refresh();
      })
      .subscribe((status) => setRealtimeLive(status === "SUBSCRIBED"));
    return () => {
      setRealtimeLive(false);
      void client.removeChannel(channel);
    };
  }, [gameRead?.game?.roomId, refresh, token]);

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
        const response = await fetch(`/api/rooms/${code}/game/commands`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            commandId,
            expectedVersion,
            command: action.command satisfies GameCommand,
          }),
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
        if (responseInformationCount > acknowledgedInfoCount) {
          if (informationKey) {
            try {
              window.sessionStorage.setItem(
                informationKey,
                String(responseInformationCount),
              );
            } catch {
              // Keep the response visible when browser storage is unavailable.
            }
          }
          setAcknowledgedInfoCount(responseInformationCount);
          setActiveView("role");
          setRoleVisible(true);
        }
        const latest = await settleCommand(result);
        const informationCount = latest?.privateState?.information.length ?? 0;
        if (!responseSnapshot && informationCount > acknowledgedInfoCount) {
          if (informationKey) {
            try {
              window.sessionStorage.setItem(
                informationKey,
                String(informationCount),
              );
            } catch {
              // Keep the response visible when browser storage is unavailable.
            }
          }
          setAcknowledgedInfoCount(informationCount);
          setActiveView("role");
          setRoleVisible(true);
        }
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

  const game = gameRead?.game;
  const privateView = gameRead?.privateState;
  const publicView = game?.publicState;
  const currentRoleKey =
    game?.id && gameRead?.currentPlayerId
      ? roleAcknowledgmentKey(game.id, gameRead.currentPlayerId)
      : null;
  useEffect(() => {
    if (!currentRoleKey) return;
    try {
      setAcknowledgedRoleKey(
        window.localStorage.getItem(currentRoleKey) === "1"
          ? currentRoleKey
          : null,
      );
    } catch {
      setAcknowledgedRoleKey(null);
    }
    setCheckedRoleKey(currentRoleKey);
    const syncAcknowledgment = (event: StorageEvent) => {
      if (event.key !== currentRoleKey) return;
      setAcknowledgedRoleKey(event.newValue === "1" ? currentRoleKey : null);
      setRoleVisible(false);
    };
    window.addEventListener("storage", syncAcknowledgment);
    return () => window.removeEventListener("storage", syncAcknowledgment);
  }, [currentRoleKey]);
  const roleCheckPending = Boolean(
    privateView && currentRoleKey && checkedRoleKey !== currentRoleKey,
  );
  const isRoleIntroductionVisible = Boolean(
    privateView &&
    currentRoleKey &&
    checkedRoleKey === currentRoleKey &&
    acknowledgedRoleKey !== currentRoleKey,
  );
  function acknowledgeRole() {
    if (!currentRoleKey) return;
    try {
      window.localStorage.setItem(currentRoleKey, "1");
    } catch {
      // Keep this session usable when browser storage is unavailable.
    }
    setAcknowledgedRoleKey(currentRoleKey);
    setRoleVisible(false);
    const count = privateView?.information.length ?? 0;
    if (informationKey) {
      try {
        window.sessionStorage.setItem(informationKey, String(count));
      } catch {
        /* Storage can be disabled. */
      }
    }
    setAcknowledgedInfoCount(count);
  }
  const hasNewInformation = Boolean(
    privateView && privateView.information.length > acknowledgedInfoCount,
  );
  useEffect(() => {
    if (!roleVisible || activeView !== "role" || !hasNewInformation) return;
    const count = privateView?.information.length ?? 0;
    if (informationKey) {
      try {
        window.sessionStorage.setItem(informationKey, String(count));
      } catch {
        // The open role view still acknowledges information if storage is unavailable.
      }
    }
    setAcknowledgedInfoCount(count);
  }, [
    activeView,
    hasNewInformation,
    informationKey,
    privateView?.information.length,
    roleVisible,
  ]);
  const attention = getActionAttention({
    phase: game?.phase,
    privateView,
    publicView,
    playerId: gameRead?.currentPlayerId,
    hasUnreadInformation: hasNewInformation,
  });
  const canShowRole =
    roleVisible &&
    acknowledgedRoleKey === currentRoleKey &&
    attention !== "vote";
  const dayActions =
    game?.phase === "day"
      ? (privateView?.actions.filter(
          (action) =>
            action.command.type === "NOMINATE" ||
            action.command.type === "VOTE" ||
            action.command.type === "ADVANCE_VOTE" ||
            action.command.type === "ADVANCE_NOMINATION" ||
            action.command.type === "OPEN_NOMINATIONS" ||
            action.command.type === "CLOSE_NOMINATIONS",
        ) ?? [])
      : [];
  const roleActions =
    privateView?.actions.filter(
      (action) =>
        action.command.type !== "NOMINATE" &&
        action.command.type !== "VOTE" &&
        action.command.type !== "SLAYER_SHOT" &&
        action.command.type !== "DAY_ROLE_CLAIM" &&
        action.command.type !== "ADVANCE_VOTE" &&
        action.command.type !== "ADVANCE_NOMINATION" &&
        action.command.type !== "OPEN_NOMINATIONS" &&
        action.command.type !== "CLOSE_NOMINATIONS",
    ) ?? [];
  const slayerClaimActions =
    game?.phase === "day"
      ? (privateView?.actions.filter(
          (action) => action.command.type === "SLAYER_SHOT",
        ) ?? [])
      : [];
  const cannibalAbilityActions =
    privateView?.role.id === "cannibal" &&
    slayerClaimActions.length > 0 &&
    slayerClaimActions.every((action) => action.label.startsWith("Choose "));
  const gossipClaimActions =
    game?.phase === "day"
      ? (privateView?.actions.filter(
          (action) => action.command.type === "DAY_ROLE_CLAIM",
        ) ?? [])
      : [];
  const discussionSeconds = discussionDeadline
    ? Math.max(0, Math.ceil((discussionDeadline - clockNow) / 1000))
    : 0;
  const discussionClock = `${Math.floor(discussionSeconds / 60)}:${String(discussionSeconds % 60).padStart(2, "0")}`;
  const nominationSeconds = nominationDeadline
    ? Math.max(0, Math.ceil((nominationDeadline - clockNow) / 1000))
    : 0;
  const nominationClock = `${Math.floor(nominationSeconds / 60)}:${String(nominationSeconds % 60).padStart(2, "0")}`;
  const voteCountdownSeconds = voteTurnDeadline
    ? Math.max(0, Math.ceil((voteTurnDeadline - clockNow) / 1000))
    : null;

  const nominationActions = dayActions.filter(
    (action) => action.command.type === "NOMINATE",
  );
  const voteActions = dayActions.filter(
    (action) => action.command.type === "VOTE",
  );
  const hostDayActions = dayActions.filter(
    (action) =>
      action.command.type !== "NOMINATE" && action.command.type !== "VOTE",
  );
  const voteCount = publicView?.currentNomination?.votesFor ?? 0;
  const voteSeats = publicView?.currentNomination?.eligibleSeats ?? 0;
  const votesPassed = publicView?.currentNomination?.seatsPassed ?? 0;
  const votesLocked = publicView?.currentNomination?.votesLocked ?? 0;
  const votesNeeded =
    publicView?.votesRequiredToLead ?? publicView?.votesRequiredForBlock ?? 0;
  const roundTableVote: RoundTableVote | undefined =
    publicView?.nominationStage === "voting" && publicView.currentNomination
      ? {
          orderPlayerIds: publicView.currentNomination.voteOrderPlayerIds ?? [],
          raisedPlayerIds: publicView.currentNomination.ballots.map(
            (ballot) => ballot.playerId,
          ),
          seatsPassed: votesPassed,
          eligibleSeats: voteSeats,
          votesFor: voteCount,
          votesLocked,
          votesNeeded,
          currentVoterId: publicView.currentVoter?.playerId,
          nomineeId: publicView.currentNomination.nomineeId,
        }
      : undefined;
  const myVoteSeatIndex =
    publicView?.currentNomination?.voteOrderPlayerIds?.findIndex(
      (playerId) => playerId === gameRead?.currentPlayerId,
    ) ?? -1;
  const myHandRaised = Boolean(
    publicView?.currentNomination?.ballots.some(
      (ballot) => ballot.playerId === gameRead?.currentPlayerId,
    ),
  );
  const myVoteLocked =
    publicView?.nominationStage === "voting" &&
    myVoteSeatIndex >= 0 &&
    myVoteSeatIndex < votesPassed;
  useEffect(() => {
    if (attention !== "vote") return;
    setRoleVisible(false);
    setActiveView("town");
    const key = `${game?.id}:${publicView?.currentNomination?.nomineeId}:${voteTurnDeadline}`;
    if (lastVoteVibration.current === key) return;
    lastVoteVibration.current = key;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([150, 90, 150]);
    }
  }, [
    attention,
    game?.id,
    publicView?.currentNomination?.nomineeId,
    voteTurnDeadline,
  ]);
  const longestRoleWord =
    privateView?.role.name
      .split(" ")
      .reduce((longest, word) => Math.max(longest, word.length), 0) ?? 0;
  const latestNotice = publicView?.notices.at(-1);
  const latestEvent = latestNotice ? formatPublicNotice(latestNotice) : null;
  const dayTitle =
    publicView?.dayStage === "discussion"
      ? "Discussion · " + discussionClock
      : publicView?.nominationStage === "accusation-defense"
        ? "Accusation and defence · " + nominationClock
        : publicView?.nominationStage === "vote-countdown"
          ? "Vote begins · " + nominationClock
          : publicView?.nominationStage === "voting"
            ? "Vote in progress"
            : "Nominations open";

  return (
    <main
      className={
        "app-shell" +
        (publicView?.nominationStage === "voting" ? " app-shell--voting" : "")
      }
      inert={roleCheckPending || isRoleIntroductionVisible}
    >
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={"/room/" + code} className="text-link">
              ← Room
            </Link>
            <Link href={"/room/" + code + "/script"} className="text-link">
              Script ↗
            </Link>
          </div>
          <div
            className="row row--wrap"
            style={{
              marginTop: 20,
              justifyContent: "flex-start",
              gap: 8,
            }}
          >
            <p className="eyebrow" style={{ margin: 0 }}>
              {getScriptOption(game?.rulesetId ?? gameRead?.rulesetId).name} ·
              Room {code}
            </p>
            {game && (
              <span
                className={
                  "status" + (publicView?.aiEnabled ? " status--accent" : "")
                }
                role="status"
              >
                AI {publicView?.aiEnabled ? "enabled" : "disabled"}
              </span>
            )}
          </div>
          <h1 className="page-title page-title--display">
            {game?.phase === "finished"
              ? "Game over"
              : game?.phase === "night"
                ? "Night " + (game.dayNumber + 1)
                : game?.phase === "day"
                  ? "Day " + game.dayNumber
                  : "Your game"}
          </h1>
          <p className="page-subtitle">
            {game?.phase === "night"
              ? "Keep your screen private."
              : game?.phase === "day"
                ? "Talk, nominate, vote clockwise."
                : game?.phase === "finished"
                  ? publicView?.headline
                  : "The table will appear here when the game begins."}
          </p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        {!token ? (
          <section className="panel">
            <h2 className="section-title">Choose your seat</h2>
            <p className="muted">
              Select your own seat before opening the game. Private roles stay
              on each player’s screen.
            </p>
            {error && (
              <p role="alert" className="alert">
                {error}
              </p>
            )}
            <SavedSeatPicker
              code={code}
              embedded
              onSelected={() => {
                setLoading(true);
                setToken(getPlayerSession(code));
              }}
            />
            <Link
              href={"/room/" + code}
              className="btn btn--secondary btn--full"
              style={{ marginTop: 18 }}
            >
              Return to room
            </Link>
          </section>
        ) : loading && !game ? (
          <p className="panel" role="status">
            Loading your game…
          </p>
        ) : game ? (
          <>
            {game.phase === "finished" ? (
              <section className="panel panel--now" role="status">
                <span className="ribbon">The end</span>
                <h2 className="section-title">
                  {publicView?.headline ?? "The game has ended"}
                </h2>
                <p className="section-subtitle">
                  {publicView?.endReason ?? "The final roles are now public."}
                </p>
                {Boolean(publicView?.notices?.length) && (
                  <details style={{ marginTop: 16 }}>
                    <summary className="summary-label">
                      How the last day ended
                    </summary>
                    <ul className="event-list">
                      {publicView?.notices.map((notice, index) => (
                        <PublicNoticeItem
                          key={index + notice}
                          notice={notice}
                        />
                      ))}
                    </ul>
                  </details>
                )}
                {!showFinalRoles && publicView?.revealedRoles && (
                  <button
                    className="btn btn--secondary btn--full"
                    style={{ marginTop: 20 }}
                    onClick={() => setShowFinalRoles(true)}
                  >
                    Reveal all roles
                  </button>
                )}
                {showFinalRoles && publicView?.revealedRoles && (
                  <ul className="list" style={{ marginTop: 20 }}>
                    {publicView.revealedRoles.map((player) => (
                      <li className="list-row" key={player.playerId}>
                        <span className="icon-frame">
                          <RoleSprite roleName={player.roleName} size={44} />
                        </span>
                        <div className="list-row__main">
                          <span className="list-row__name">
                            {player.displayName}
                          </span>
                          <span className="muted small">
                            {player.roleName} · {player.team}
                            {player.alive ? "" : " · dead"}
                          </span>
                          {player.believedAs && (
                            <span
                              className="muted small"
                              style={{ display: "block" }}
                            >
                              Believed they were {player.believedAs}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href={"/room/" + code}
                  className="btn btn--full"
                  style={{ marginTop: 20 }}
                >
                  Return to lobby
                </Link>
              </section>
            ) : (
              <>
                <div
                  role="tablist"
                  aria-label="Game sections"
                  className="tab-bar"
                >
                  <button
                    role="tab"
                    id="town-tab"
                    aria-controls="town-panel"
                    aria-selected={activeView === "town"}
                    className="tab"
                    onClick={() => {
                      setActiveView("town");
                      setRoleVisible(false);
                    }}
                  >
                    Town
                  </button>
                  <button
                    role="tab"
                    id="role-tab"
                    aria-controls="role-panel"
                    aria-selected={activeView === "role"}
                    className="tab"
                    onClick={() => setActiveView("role")}
                  >
                    My role
                  </button>
                </div>

                {activeView === "town" ? (
                  <div
                    role="tabpanel"
                    id="town-panel"
                    aria-labelledby="town-tab"
                    className="stack"
                  >
                    {publicView?.nominationStage !== "voting" &&
                      Boolean(publicView?.notices?.length) && (
                        <details className="panel">
                          <summary className="event-summary">
                            <span className="event-summary__content">
                              <span>Night &amp; day</span>
                              {latestEvent && (
                                <span className="event-summary__latest">
                                  {[latestEvent.action, latestEvent.detail]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </span>
                          </summary>
                          <ul
                            className="event-list"
                            aria-label="Events, newest first"
                          >
                            {[...(publicView?.notices ?? [])]
                              .slice(0, -1)
                              .reverse()
                              .map((notice, index) => (
                                <PublicNoticeItem
                                  key={index + "-" + notice}
                                  notice={notice}
                                />
                              ))}
                          </ul>
                        </details>
                      )}
                    {game.phase === "night" ? (
                      <section className="panel">
                        <span className="ribbon">
                          Night {game.dayNumber + 1}
                        </span>
                        <h2 className="section-title">The village sleeps</h2>
                        <p className="section-subtitle">
                          Keep your phone nearby.
                        </p>
                      </section>
                    ) : (
                      <section
                        className={
                          "panel panel--now" +
                          (publicView?.nominationStage === "voting"
                            ? " panel--voting"
                            : "")
                        }
                      >
                        {publicView?.nominationStage !== "voting" && (
                          <span className="ribbon">Day {game.dayNumber}</span>
                        )}
                        {publicView?.nominationStage === "voting" &&
                        publicView.currentNomination ? (
                          <div className="vote-panel__heading">
                            <div>
                              <p className="eyebrow">Vote in progress</p>
                              <h2 className="section-title">
                                Voting on{" "}
                                {publicView.currentNomination.nomineeName}
                              </h2>
                              <p className="section-subtitle">
                                {votesPassed}/{voteSeats} seats counted ·{" "}
                                {publicView.currentVoter?.displayName ??
                                  "Next seat"}{" "}
                                now
                              </p>
                            </div>
                            {voteCountdownSeconds !== null && (
                              <div
                                className="vote-panel__timer"
                                role="timer"
                                aria-label={`${voteCountdownSeconds} seconds left for this seat`}
                              >
                                <strong>{voteCountdownSeconds}</strong>
                                <span>sec</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <h2 className="section-title">{dayTitle}</h2>
                        )}
                        {publicView?.dayStage === "discussion" && (
                          <p className="section-subtitle">
                            Nominations open when the timer ends.
                          </p>
                        )}
                        {publicView?.nominationStage === "voting" && (
                          <div
                            className={
                              "vote-actions vote-actions--compact" +
                              (attention === "vote"
                                ? " vote-actions--urgent"
                                : "")
                            }
                          >
                            <p className="eyebrow">Your vote</p>
                            {myVoteLocked && (
                              <p className="vote-actions__status" role="status">
                                Locked:{" "}
                                <strong>{myHandRaised ? "yes" : "no"}</strong>
                              </p>
                            )}
                            {!myVoteLocked && myVoteSeatIndex >= 0 && (
                              <p className="vote-actions__status" role="status">
                                Your hand is{" "}
                                <strong>{myHandRaised ? "up" : "down"}</strong>.{" "}
                                {attention === "vote"
                                  ? "Your seat is being counted now."
                                  : "You can change it until your seat passes."}
                              </p>
                            )}
                            {voteActions.length > 0 ? (
                              <div className="vote-actions__buttons">
                                {voteActions.map((action) => (
                                  <button
                                    key={action.id}
                                    onClick={() => void sendAction(action)}
                                    disabled={Boolean(actionId)}
                                    className={
                                      "btn btn--full" +
                                      (action.command.vote === false
                                        ? " btn--secondary"
                                        : "")
                                    }
                                  >
                                    {actionId === action.id && (
                                      <LoaderCircle
                                        className="animate-spin"
                                        size={18}
                                      />
                                    )}
                                    {action.label}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              !myVoteLocked &&
                              myVoteSeatIndex < 0 && (
                                <p className="muted">
                                  You have no vote available in this round.
                                </p>
                              )
                            )}
                            {voteActions.length > 0 &&
                              publicView?.players.find(
                                (player) =>
                                  player.id === gameRead?.currentPlayerId,
                              )?.alive === false && (
                                <p className="muted small vote-actions__hint">
                                  A ghost vote is spent only on yes.
                                </p>
                              )}
                          </div>
                        )}
                        {publicView?.currentNomination && (
                          <div
                            className={
                              publicView.nominationStage === "voting"
                                ? "vote-panel__body"
                                : ""
                            }
                            style={{
                              marginTop:
                                publicView.nominationStage === "voting"
                                  ? 8
                                  : 16,
                            }}
                          >
                            {publicView.nominationStage !== "voting" && (
                              <>
                                <p className="eyebrow">Current nomination</p>
                                <p
                                  style={{
                                    fontSize: 22,
                                    margin: "6px 0",
                                    overflowWrap: "anywhere",
                                  }}
                                >
                                  {publicView.currentNomination.nominatorName ??
                                    "A player"}{" "}
                                  → {publicView.currentNomination.nomineeName}
                                </p>
                              </>
                            )}
                            {publicView.nominationStage ===
                              "accusation-defense" && (
                              <p className="muted">
                                The nominator can make an accusation and the
                                nominee can respond. This timer is a suggestion;
                                the host starts the vote when everyone is ready.
                              </p>
                            )}
                            {publicView.nominationStage ===
                              "vote-countdown" && (
                              <p className="muted">
                                Voting starts when the five-second buffer ends.
                                You can raise or lower your hand now.
                              </p>
                            )}
                          </div>
                        )}
                        {publicView?.nominationStage === "vote-countdown" &&
                          voteActions.length > 0 && (
                            <div
                              className="stack vote-actions"
                              style={{ marginTop: 18 }}
                            >
                              {voteActions.map((action) => (
                                <button
                                  key={action.id}
                                  onClick={() => void sendAction(action)}
                                  disabled={Boolean(actionId)}
                                  className={
                                    "btn btn--full" +
                                    (action.command.vote === false
                                      ? " btn--secondary"
                                      : "")
                                  }
                                >
                                  {action.label}
                                </button>
                              ))}
                              <p className="muted small">
                                Votes are counted clockwise after the buffer.
                              </p>
                            </div>
                          )}
                        {nominationActions.length > 0 && (
                          <div style={{ marginTop: 18 }}>
                            <ActionChoices
                              actions={nominationActions}
                              players={publicView?.players ?? []}
                              onAction={(action) => void sendAction(action)}
                              busy={Boolean(actionId)}
                              label="Nominate a player"
                            />
                            {nominationError && (
                              <p
                                role="alert"
                                className="alert"
                                style={{ marginTop: 12 }}
                              >
                                {nominationError}
                              </p>
                            )}
                          </div>
                        )}
                        {hostDayActions.length > 0 && (
                          <div style={{ marginTop: 18 }}>
                            <p className="eyebrow">Room host controls</p>
                            <div className="stack" style={{ marginTop: 10 }}>
                              {hostDayActions.map((action) => (
                                <button
                                  key={action.id}
                                  onClick={() => void sendAction(action)}
                                  disabled={Boolean(actionId)}
                                  className="btn btn--secondary btn--full"
                                >
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                    {publicView?.executionBlock && (
                      <section className="panel">
                        <span className="status status--accent">
                          On the block
                        </span>
                        <h2 className="section-title" style={{ marginTop: 10 }}>
                          {publicView.executionBlock.nomineeName}
                        </h2>
                        <p className="muted">
                          {publicView.executionBlock.votes} votes · a later
                          nominee needs more.
                        </p>
                      </section>
                    )}
                    {publicView?.executionBlockTied && (
                      <p role="status" className="panel">
                        Vote tied. No one on the block.
                      </p>
                    )}

                    <section className="panel table-panel">
                      <h2 className="section-title">Around the table</h2>
                      <p className="section-subtitle">
                        {roundTableVote
                          ? "Follow the vote clockwise around the table."
                          : "Seats run clockwise from the top."}
                      </p>
                      <RoundTable
                        players={publicView?.players ?? []}
                        currentPlayerId={gameRead?.currentPlayerId}
                        highlightedPlayerId={publicView?.highlightedPlayerId}
                        vote={roundTableVote}
                      />
                    </section>
                  </div>
                ) : (
                  <div
                    role="tabpanel"
                    id="role-panel"
                    aria-labelledby="role-tab"
                  >
                    <section className="panel">
                      <span className="ribbon">Private role</span>
                      {!privateView ? (
                        <>
                          <h2 className="section-title">
                            Waiting for your information
                          </h2>
                          <p className="muted">
                            Your private role appears here when the game is
                            ready.
                          </p>
                        </>
                      ) : !canShowRole ? (
                        <>
                          <h2 className="section-title">Only for your eyes</h2>
                          <p className="muted">
                            Turn your screen away before revealing.
                          </p>
                          <button
                            className="btn btn--full"
                            style={{ marginTop: 18 }}
                            onClick={revealRole}
                          >
                            Reveal private view
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="icon-frame icon-frame--large">
                            <RoleSprite
                              roleName={privateView.role.name}
                              size={88}
                            />
                          </div>
                          <h2
                            className={
                              "private-role-name" +
                              (longestRoleWord >= 12
                                ? " private-role-name--very-long"
                                : longestRoleWord >= 10
                                  ? " private-role-name--long"
                                  : "")
                            }
                          >
                            {privateView.role.name}
                          </h2>
                          <p
                            className={
                              "team-tag team-tag--" +
                              privateView.role.team.toLowerCase()
                            }
                          >
                            {privateView.role.team}
                          </p>
                          {game.phase === "night" &&
                            roleActions.some(
                              (action) =>
                                action.command.type === "NIGHT_CHOOSE",
                            ) && (
                              <p
                                className="status status--accent"
                                style={{ marginTop: 14 }}
                              >
                                Action needed now
                              </p>
                            )}
                          <div className="divider" />
                          <p className="ability-text">
                            {privateView.role.ability}
                          </p>
                          {game.phase === "night" && privateView.prompt && (
                            <div
                              className="panel panel--now"
                              style={{ marginTop: 22 }}
                            >
                              <p className="eyebrow">What to do now</p>
                              <p style={{ margin: "8px 0 0" }}>
                                {privateView.prompt}
                              </p>
                            </div>
                          )}
                          {roleActions.length > 0 && (
                            <div
                              className={
                                game.phase === "night" ? "panel panel--now" : ""
                              }
                              style={{ marginTop: 22 }}
                            >
                              {game.phase === "night" && (
                                <h3
                                  className="section-title"
                                  style={{ fontSize: 21, marginBottom: 12 }}
                                >
                                  Make your choice
                                </h3>
                              )}
                              <ActionChoices
                                actions={roleActions}
                                players={publicView?.players ?? []}
                                onAction={(action) => void sendAction(action)}
                                busy={Boolean(actionId)}
                                label="Choose a player"
                                selfId={gameRead?.currentPlayerId}
                                selfTargetWarning={
                                  privateView.role.name === "Imp"
                                    ? "Choosing yourself kills you tonight. If an eligible Minion is alive, they become the Imp."
                                    : undefined
                                }
                              />
                            </div>
                          )}
                          {gossipClaimActions.length > 0 && (
                            <details
                              className="panel"
                              style={{ marginTop: 22 }}
                            >
                              <summary className="event-summary">
                                Claim Gossip
                              </summary>
                              <div style={{ marginTop: 16 }}>
                                <ActionChoices
                                  actions={gossipClaimActions}
                                  players={publicView?.players ?? []}
                                  onAction={(action) => void sendAction(action)}
                                  busy={Boolean(actionId)}
                                  label="Choose a player to make a statement about"
                                />
                              </div>
                            </details>
                          )}
                          {slayerClaimActions.length > 0 && (
                            <details
                              className="panel"
                              style={{ marginTop: 22 }}
                            >
                              <summary className="event-summary">
                                {cannibalAbilityActions
                                  ? "Claim Slayer (optional)"
                                  : privateView.role.id === "slayer"
                                    ? "Use Slayer ability (optional)"
                                    : "Claim Slayer (optional)"}
                              </summary>
                              <p className="section-subtitle">
                                {cannibalAbilityActions
                                  ? "Your shot is announced to the table. If your ability works and you choose the Demon, they die."
                                  : privateView.role.id === "slayer"
                                    ? "Once per game during the day, publicly choose a player; the Demon dies if chosen."
                                    : "Anyone can claim Slayer during the day. Your shot is announced to the table; only a real Slayer can kill."}
                              </p>
                              <div style={{ marginTop: 16 }}>
                                <ActionChoices
                                  actions={slayerClaimActions}
                                  players={publicView?.players ?? []}
                                  onAction={(action) => void sendAction(action)}
                                  busy={Boolean(actionId)}
                                  label="Choose a target"
                                />
                              </div>
                            </details>
                          )}
                          {privateView.information.length > 0 && (
                            <section
                              className="panel panel--now"
                              style={{ marginTop: 22 }}
                            >
                              <h3
                                className="section-title"
                                style={{ fontSize: 21 }}
                              >
                                Information received
                              </h3>
                              <ul
                                className="notice-list"
                                style={{ marginTop: 12 }}
                              >
                                {[...privateView.information]
                                  .reverse()
                                  .map((info, index) => (
                                    <li key={index + "-" + info}>
                                      <PrivateInformation value={info} />
                                    </li>
                                  ))}
                              </ul>
                            </section>
                          )}
                          <button
                            type="button"
                            className="btn btn--full"
                            style={{ marginTop: 18 }}
                            onClick={() => setRoleVisible(false)}
                          >
                            Hide private view
                          </button>
                        </>
                      )}
                    </section>
                  </div>
                )}
              </>
            )}
            {gameRead.isHost && gameRead.botActionPending && botTurnError && (
              <p role="alert" className="alert" style={{ marginTop: 16 }}>
                {botTurnError} Retrying…
              </p>
            )}
            {error && (
              <p role="alert" className="alert" style={{ marginTop: 16 }}>
                {error}
              </p>
            )}
          </>
        ) : (
          <section className="panel">
            <h2 className="section-title">No game has started</h2>
            <p className="muted">
              {error || "Return to the lobby to wait for the room host."}
            </p>
            <Link href={"/room/" + code} className="btn btn--full">
              Return to lobby
            </Link>
          </section>
        )}
      </div>
      {isRoleIntroductionVisible && privateView && (
        <PrivateRolePanel
          privateView={privateView}
          onAcknowledgeRole={acknowledgeRole}
        />
      )}
    </main>
  );
}
