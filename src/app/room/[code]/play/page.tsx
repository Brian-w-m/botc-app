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
import ActionChoices from "@/components/ActionChoices";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { getPlayerSession } from "@/lib/rooms/client-session";

type GameRead = {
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
  const [error, setError] = useState("");
  const [realtimeLive, setRealtimeLive] = useState(false);
  const pollInFlight = useRef(false);
  const [activeView, setActiveView] = useState<"town" | "role">("town");
  const [roleVisible, setRoleVisible] = useState(false);

  useEffect(() => {
    const hideWhenBackgrounded = () => {
      if (document.hidden) setRoleVisible(false);
    };
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    return () => document.removeEventListener("visibilitychange", hideWhenBackgrounded);
  }, []);

  useEffect(() => {
    setRoleVisible(false);
  }, [gameRead?.game?.id, gameRead?.game?.phase]);

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      const savedToken = getPlayerSession(normalized);
      setToken(savedToken);
      if (!savedToken) setLoading(false);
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
  }, [
    pollNominationId,
    pollNominationStage,
    realtimeLive,
    refresh,
    token,
  ]);

  useEffect(() => {
    if (!token || !code || !gameRead?.isHost || !gameRead.botActionPending)
      return;
    const timer = window.setInterval(() => {
      void fetch(`/api/rooms/${code}/game/bots/advance`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(async (response) => {
          if (!response.ok) return;
          const result = await response.json();
          if (result.advanced) await settleCommand(result);
        })
        .catch(() => undefined);
    }, 1000);
    return () => window.clearInterval(timer);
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
  }, [
    nightDayNumber,
    nightGameId,
    nightPhase,
    nightActionCandidates,
  ]);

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
        commandId: crypto.randomUUID(),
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
      !stage ||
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
        latest.game.publicState.nominationStage !== stage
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
          commandId: crypto.randomUUID(),
          expectedVersion: latest.game.version,
          command: {
            type: "ADVANCE_NOMINATION",
            nomineeId: nomination.nomineeId,
            stage,
          },
        }),
      })
        .then(async (response) => {
          if (!response.ok)
            setError(
              "The nomination timer could not advance. Refreshing the game…",
            );
          const result = await response.json();
          await settleCommand(result);
          if (result.pending)
            window.setTimeout(() => {
              if (nominationAdvancePending.current === requestKey)
                nominationAdvancePending.current = null;
            }, 500);
        })
        .catch(() =>
          setError("The nomination timer could not advance. Retrying…"),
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
          commandId: crypto.randomUUID(),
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
    const commandId = crypto.randomUUID();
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
        await settleCommand(result);
        return;
      }
      throw new Error(
        "The game is changing quickly. It has been refreshed; please try your action again.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "That action could not be submitted.",
      );
      await refresh();
    } finally {
      setActionId("");
    }
  }

  const game = gameRead?.game;
  const privateView = gameRead?.privateState;
  const publicView = game?.publicState;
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
        action.command.type !== "ADVANCE_VOTE" &&
        action.command.type !== "ADVANCE_NOMINATION" &&
        action.command.type !== "OPEN_NOMINATIONS" &&
        action.command.type !== "CLOSE_NOMINATIONS",
    ) ?? [];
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

  const nominationActions = dayActions.filter((action) => action.command.type === "NOMINATE");
  const voteActions = dayActions.filter((action) => action.command.type === "VOTE");
  const hostDayActions = dayActions.filter(
    (action) => action.command.type !== "NOMINATE" && action.command.type !== "VOTE",
  );
  const voteCount = publicView?.currentNomination?.votesFor ?? 0;
  const voteSeats =
    publicView?.players.filter((player) => player.alive || player.hasGhostVote)
      .length ?? 0;
  const votesNeeded = publicView?.votesRequiredForBlock ?? 0;
  const longestRoleWord =
    privateView?.role.name
      .split(" ")
      .reduce((longest, word) => Math.max(longest, word.length), 0) ?? 0;
  const dayTitle = publicView?.dayStage === "discussion"
    ? "Discussion · " + discussionClock
    : publicView?.nominationStage === "accusation"
      ? "Accusation · " + nominationClock
      : publicView?.nominationStage === "defense"
        ? "Defence · " + nominationClock
        : publicView?.nominationStage === "countdown"
          ? "Vote begins · " + nominationClock
          : publicView?.nominationStage === "voting"
            ? "Vote in progress"
            : "Nominations open";

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={"/room/" + code} className="text-link">← Room</Link>
            <Link href={"/room/" + code + "/script"} className="text-link">Script ↗</Link>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>Trouble Brewing · Room {code}</p>
          <h1 className="page-title page-title--pixel">
            {game?.phase === "finished" ? "Game over" : game?.phase === "night" ? "Night " + game.dayNumber : game?.phase === "day" ? "Day " + game.dayNumber : "Your game"}
          </h1>
          <p className="page-subtitle">
            {game?.phase === "night" ? "Keep your screen private. Nightfall will guide each player in turn."
              : game?.phase === "day" ? "Talk together, nominate, and follow the clockwise vote."
                : game?.phase === "finished" ? publicView?.headline : "The table will appear here when the game begins."}
          </p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        {!token ? (
          <section className="panel">
            <h2 className="section-title">Player session unavailable</h2>
            <p className="muted">Join the room again from this device to continue.</p>
            <Link href={"/room/" + code} className="btn btn--full">Return to room</Link>
          </section>
        ) : loading && !game ? (
          <p className="panel" role="status">Loading your game…</p>
        ) : game ? (
          <>
            {game.phase === "finished" ? (
              <section className="panel panel--now" role="status">
                <span className="ribbon">The end</span>
                <h2 className="section-title">{publicView?.headline ?? "The game has ended"}</h2>
                <p className="section-subtitle">The final roles are now public.</p>
                {publicView?.revealedRoles && (
                  <ul className="list" style={{ marginTop: 20 }}>
                    {publicView.revealedRoles.map((player) => (
                      <li className="list-row" key={player.playerId}>
                        <span className="icon-frame"><RoleSprite roleName={player.roleName} size={44} /></span>
                        <div className="list-row__main">
                          <span className="list-row__name">{player.displayName}</span>
                          <span className="muted small">{player.roleName} · {player.team}{player.alive ? "" : " · dead"}</span>
                          {player.believedAs && <span className="muted small" style={{ display: "block" }}>Believed they were {player.believedAs}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href={"/room/" + code} className="btn btn--full" style={{ marginTop: 20 }}>Return to lobby</Link>
              </section>
            ) : (
              <>
                <div role="tablist" aria-label="Game sections" className="tab-bar">
                  <button role="tab" id="town-tab" aria-controls="town-panel"
                    aria-selected={activeView === "town"} className="tab"
                    onClick={() => { setActiveView("town"); setRoleVisible(false); }}>Town</button>
                  <button role="tab" id="role-tab" aria-controls="role-panel"
                    aria-selected={activeView === "role"} className="tab"
                    onClick={() => setActiveView("role")}>
                    My role{roleActions.length > 0 ? " · action" : ""}
                  </button>
                </div>

                {activeView === "town" ? (
                  <div role="tabpanel" id="town-panel" aria-labelledby="town-tab" className="stack">
                    {game.phase === "night" ? (
                      <section className={roleActions.length ? "panel panel--now" : "panel"}>
                        <span className="ribbon">Night {game.dayNumber}</span>
                        <h2 className="section-title">{roleActions.length ? "Your private turn is ready" : "The village sleeps"}</h2>
                        <p className="section-subtitle">
                          {roleActions.length
                            ? "Open your private role to read the prompt and make your choice."
                            : "Nightfall is guiding the night. Your screen will update when you need to act."}
                        </p>
                        {roleActions.length > 0 && (
                          <button className="btn btn--full" style={{ marginTop: 18 }}
                            onClick={() => setActiveView("role")}>Open private role</button>
                        )}
                      </section>
                    ) : (
                      <section className="panel panel--now">
                        <span className="ribbon">Day {game.dayNumber}</span>
                        <h2 className="section-title">{dayTitle}</h2>
                        {publicView?.dayStage === "discussion" && (
                          <p className="section-subtitle">Nominations will open when the timer ends. The room host can start them early.</p>
                        )}
                        {publicView?.currentNomination && (
                          <div style={{ marginTop: 16 }}>
                            <p className="eyebrow">Current nomination</p>
                            <p style={{ fontSize: 22, margin: "6px 0", overflowWrap: "anywhere" }}>
                              {publicView.currentNomination.nominatorName ?? "A player"} → {publicView.currentNomination.nomineeName}
                            </p>
                            {publicView.nominationStage === "accusation" && <p className="muted">The nominator makes their accusation.</p>}
                            {publicView.nominationStage === "defense" && <p className="muted">The nominee makes their defence.</p>}
                            {publicView.nominationStage === "countdown" && <p className="muted">The clockwise vote begins with the nominee.</p>}
                            {publicView.nominationStage === "voting" && (
                              <>
                                <p className="muted">
                                  Voting now: <strong>{publicView.currentVoter?.displayName ?? "Next seat"}</strong>
                                  {voteCountdownSeconds !== null ? " · " + voteCountdownSeconds + "s left" : ""}
                                </p>
                                <div className="vote-counts" aria-label={voteCount + " yes votes, " + votesNeeded + " needed"}>
                                  <div className="vote-counts__item">
                                    <strong className="vote-count">{voteCount}</strong>
                                    <span className="vote-counts__label">Yes votes</span>
                                  </div>
                                  <div className="vote-counts__item">
                                    <strong className="vote-count">{votesNeeded}</strong>
                                    <span className="vote-counts__label">Needed</span>
                                  </div>
                                </div>
                                <div className="vote-meter" role="img"
                                  aria-label={voteCount + " yes votes, " + votesNeeded + " needed; " + voteSeats + " seats can vote"}>
                                  {Array.from({ length: voteSeats }, (_, index) => (
                                    <span key={index}
                                      className={"vote-meter__segment" + (index < voteCount ? " vote-meter__segment--filled" : "")}
                                      style={index === votesNeeded - 1 ? { borderRightWidth: 4, borderRightColor: "var(--accent)" } : undefined} />
                                  ))}
                                </div>
                              </>
                            )}
                          </div>
                        )}
                        {publicView?.nominationStage === "voting" && (
                          <div style={{ marginTop: 18 }}>
                            {voteActions.length > 0 ? (
                              <div className="stack">
                                {voteActions.map((action) => (
                                  <button key={action.id} onClick={() => void sendAction(action)}
                                    disabled={Boolean(actionId)}
                                    className={"btn btn--full" + (action.command.vote === false ? " btn--secondary" : "")}>
                                    {actionId === action.id && <LoaderCircle className="animate-spin" size={18} />}
                                    {action.label}
                                  </button>
                                ))}
                                <p className="muted small">Keep your hand down for no. A dead player’s ghost vote is spent only when they vote yes.</p>
                              </div>
                            ) : <p className="muted">Your seat may already have passed, or you have no vote available.</p>}
                          </div>
                        )}
                        {publicView?.nominationStage === "countdown" && voteActions.length > 0 && (
                          <div className="stack" style={{ marginTop: 18 }}>
                            {voteActions.map((action) => (
                              <button key={action.id} onClick={() => void sendAction(action)}
                                disabled={Boolean(actionId)}
                                className={"btn btn--full" + (action.command.vote === false ? " btn--secondary" : "")}>
                                {action.label}
                              </button>
                            ))}
                            <p className="muted small">You may raise your hand before the sweep reaches your seat.</p>
                          </div>
                        )}
                        {nominationActions.length > 0 && (
                          <div style={{ marginTop: 18 }}>
                            <ActionChoices actions={nominationActions} players={publicView?.players ?? []}
                              onAction={(action) => void sendAction(action)} busy={Boolean(actionId)}
                              label="Nominate a player" />
                          </div>
                        )}
                        {hostDayActions.length > 0 && (
                          <div style={{ marginTop: 18 }}>
                            <p className="eyebrow">Room host controls</p>
                            <div className="stack" style={{ marginTop: 10 }}>
                              {hostDayActions.map((action) => (
                                <button key={action.id} onClick={() => void sendAction(action)}
                                  disabled={Boolean(actionId)} className="btn btn--secondary btn--full">{action.label}</button>
                              ))}
                            </div>
                          </div>
                        )}
                      </section>
                    )}

                    {publicView?.executionBlock && (
                      <section className="panel">
                        <span className="status status--accent">On the block</span>
                        <h2 className="section-title" style={{ marginTop: 10 }}>{publicView.executionBlock.nomineeName}</h2>
                        <p className="muted">{publicView.executionBlock.votes} votes. A later nominee needs more votes to replace them.</p>
                      </section>
                    )}
                    {publicView?.executionBlockTied && (
                      <p role="status" className="panel">The leading nominations are tied. No one is currently on the block.</p>
                    )}

                    <section className="panel">
                      <h2 className="section-title">Around the table</h2>
                      <p className="section-subtitle">Players are shown in seating order.</p>
                      <ol className="list" style={{ marginTop: 12 }}>
                        {publicView?.players.map((player, index) => (
                          <li className="list-row" key={player.id}>
                            <span className="muted" style={{ width: 24 }}>{index + 1}</span>
                            <div className="list-row__main">
                              <span className="list-row__name">{player.displayName}</span>
                              <span className="muted small">{player.alive ? "Alive" : player.hasGhostVote ? "Dead · ghost vote available" : "Dead · ghost vote used"}</span>
                            </div>
                            {publicView.highlightedPlayerId === player.id && (
                              <span className="status status--accent">{publicView.nominationStage === "countdown" ? "Starts" : "Now"}</span>
                            )}
                            {publicView.currentNomination?.nomineeId === player.id && (
                              <span className="status">Nominee</span>
                            )}
                          </li>
                        ))}
                      </ol>
                    </section>
                    {Boolean(publicView?.notices?.length) && (
                      <details className="panel">
                        <summary className="section-title" style={{ cursor: "pointer" }}>This night &amp; day</summary>
                        <ol className="notice-list" aria-live="polite" style={{ marginTop: 16 }}>
                          {publicView?.notices.map((notice, index) => <li key={index + "-" + notice}>{notice}</li>)}
                        </ol>
                      </details>
                    )}
                  </div>
                ) : (
                  <div role="tabpanel" id="role-panel" aria-labelledby="role-tab">
                    <section className="panel">
                      <span className="ribbon">Private role</span>
                      {!privateView ? (
                        <>
                          <h2 className="section-title">Waiting for your information</h2>
                          <p className="muted">Your private role appears here when the game is ready.</p>
                        </>
                      ) : !roleVisible ? (
                        <>
                          <h2 className="section-title">Only for your eyes</h2>
                          <p className="muted">Make sure no one else can see your screen before revealing your role.</p>
                          <button className="btn btn--full" style={{ marginTop: 18 }}
                            onClick={() => setRoleVisible(true)}>Reveal my role</button>
                        </>
                      ) : (
                        <>
                          <div className="row" style={{ alignItems: "flex-start" }}>
                            <div className="icon-frame icon-frame--large">
                              <RoleSprite roleName={privateView.role.name} size={88} />
                            </div>
                            <button className="btn btn--secondary btn--small" onClick={() => setRoleVisible(false)}>Hide role</button>
                          </div>
                          <h2 className={
                            "private-role-name" +
                            (longestRoleWord >= 12 ? " private-role-name--very-long" :
                              longestRoleWord >= 10 ? " private-role-name--long" : "")
                          }>{privateView.role.name}</h2>
                          <p className={"team-tag team-tag--" + privateView.role.team.toLowerCase()}>{privateView.role.team}</p>
                          <div className="divider" />
                          <p className="ability-text">{privateView.role.ability}</p>
                          {privateView.information.length > 0 && (
                            <section style={{ marginTop: 22 }}>
                              <h3 className="section-title" style={{ fontSize: 21 }}>What you know</h3>
                              <ul className="notice-list" style={{ marginTop: 12 }}>
                                {privateView.information.map((info, index) => <li key={index + "-" + info}>{info}</li>)}
                              </ul>
                            </section>
                          )}
                          {privateView.prompt && (
                            <div className="panel panel--now" style={{ marginTop: 22 }}>
                              <p className="eyebrow">Your prompt</p>
                              <p style={{ margin: "8px 0 0" }}>{privateView.prompt}</p>
                            </div>
                          )}
                          {roleActions.length > 0 && (
                            <div style={{ marginTop: 22 }}>
                              <ActionChoices actions={roleActions} players={publicView?.players ?? []}
                                onAction={(action) => void sendAction(action)} busy={Boolean(actionId)}
                                label="Choose a player" />
                            </div>
                          )}
                          {roleActions.length === 0 && (
                            <p className="muted small" style={{ marginTop: 18 }}>No private action is waiting for you.</p>
                          )}
                        </>
                      )}
                    </section>
                  </div>
                )}
              </>
            )}
            {error && <p role="alert" className="alert" style={{ marginTop: 16 }}>{error}</p>}
          </>
        ) : (
          <section className="panel">
            <h2 className="section-title">No game has started</h2>
            <p className="muted">{error || "Return to the lobby to wait for the room host."}</p>
            <Link href={"/room/" + code} className="btn btn--full">Return to lobby</Link>
          </section>
        )}
      </div>
    </main>
  );
}
