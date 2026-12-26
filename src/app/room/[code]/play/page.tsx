"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Clipboard } from "lucide-react";
import PrivateRolePanel from "@/components/game/PrivateRolePanel";
import FinishedGame from "@/components/game/FinishedGame";
import GameStage from "@/components/game/GameStage";
import HostControls from "@/components/game/HostControls";
import PrivateRoleView from "@/components/game/PrivateRoleView";
import TownView from "@/components/game/TownView";
import { getScriptOption } from "@/lib/games/script-options";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import { getActionAttention } from "@/lib/games/action-attention";
import { useBotTurns } from "@/hooks/useBotTurns";
import { useCopyInviteLink } from "@/hooks/useCopyInviteLink";
import { useGame, type GameRead } from "@/hooks/useGame";
import { useGameActions } from "@/hooks/useGameActions";
import { useNominationTimers } from "@/hooks/useNominationTimers";
import { usePrivateRole } from "@/hooks/usePrivateRole";
import { useRoomSession } from "@/hooks/useRoomSession";
import { useVoteSweep } from "@/hooks/useVoteSweep";
import { getPlayerSession } from "@/lib/rooms/client-session";

function getPageTitle(game?: GameRead["game"]) {
  switch (game?.phase) {
    case "finished":
      return "Game over";
    case "night":
      return `Night ${game.dayNumber + 1}`;
    case "day":
      return `Day ${game.dayNumber}`;
    default:
      return "Your game";
  }
}

export default function PlayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code, token, setToken, loading, setLoading } = useRoomSession(params);
  const lastNightVibration = useRef<string | null>(null);
  const lastVoteVibration = useRef<string | null>(null);
  const [activeView, setActiveView] = useState<"town" | "role">("town");
  const [roleVisible, setRoleVisible] = useState(false);
  const { gameRead, gameReadRef, error, setError, refresh, settleCommand } =
    useGame({ code, token, setToken, setLoading, setRoleVisible });
  const {
    hasNewInformation,
    isRoleAcknowledged,
    isRoleIntroductionVisible,
    roleCheckPending,
    acknowledgeRole,
    revealRole,
    showNewInformation,
  } = usePrivateRole({
    gameRead,
    activeView,
    setActiveView,
    roleVisible,
    setRoleVisible,
  });
  const { actionId, nominationError, sendAction } = useGameActions({
    code,
    token,
    gameRead,
    refresh,
    settleCommand,
    setError,
    showNewInformation,
  });

  const { copied, copyInviteLink } = useCopyInviteLink(code, setError);
  const botTurnError = useBotTurns({ code, token, gameRead, settleCommand });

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

  const voteTurnDeadline = gameRead?.game?.publicState.voteTurnEndsAt ?? null;
  useNominationTimers({
    code,
    token,
    gameRead,
    gameReadRef,
    refresh,
    settleCommand,
    setError,
  });

  useVoteSweep({
    code,
    token,
    gameRead,
    gameReadRef,
    refresh,
    settleCommand,
    setError,
  });

  const game = gameRead?.game;
  const isOpening = loading && !game;
  const privateView = gameRead?.privateState;
  const publicView = game?.publicState;
  const attention = getActionAttention({
    phase: game?.phase,
    privateView,
    publicView,
    playerId: gameRead?.currentPlayerId,
    hasUnreadInformation: hasNewInformation,
  });
  const canShowRole = roleVisible && isRoleAcknowledged && attention !== "vote";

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

  return (
    <main
      className={
        "app-shell" +
        (publicView?.nominationStage === "voting" ? " app-shell--voting" : "")
      }
      inert={roleCheckPending || isRoleIntroductionVisible}
    >
      <header className="page-header page-header--sticky">
        <div className="header-inner">
          <div className="header-top">
            <Link href={"/room/" + code} className="text-link">
              ← Room
            </Link>
            <Link
              href={"/room/" + code + "/script"}
              className="btn btn--secondary btn--small"
            >
              <BookOpen size={18} aria-hidden="true" />
              {isOpening
                ? "Script"
                : getScriptOption(game?.rulesetId ?? gameRead?.rulesetId).name}
              {!isOpening && <span className="sr-only"> script</span>}
            </Link>
          </div>
          <div className="row page-header__status">
            <div>
              <h1 className="page-title page-title--display">
                {isOpening ? "\u00a0" : getPageTitle(game)}
              </h1>
              {game?.phase === "day" && publicView && (
                <p className="game-stage">
                  <GameStage publicView={publicView} />
                </p>
              )}
            </div>
            {code && (
              <button
                type="button"
                className="room-code"
                onClick={() => void copyInviteLink()}
              >
                <span className="eyebrow" aria-live="polite">
                  {copied ? "Copied" : "Room code"}
                </span>
                <span className="room-code__value code-text">
                  {code}
                  {copied ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <Clipboard size={18} aria-hidden="true" />
                  )}
                </span>
                <span className="sr-only">Copy invite link</span>
              </button>
            )}
          </div>
          {game?.phase === "day" && (
            <HostControls
              actions={privateView?.actions ?? []}
              busy={Boolean(actionId)}
              onAction={(action) => void sendAction(action)}
            />
          )}
        </div>
      </header>
      <div className="app-container app-container--narrow">
        {!token ? (
          <section className="section">
            <h2 className="section-title">Choose your seat</h2>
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
              style={{ marginTop: 16 }}
            >
              Return to room
            </Link>
          </section>
        ) : loading && !game ? (
          <p className="section" role="status">
            Loading your game…
          </p>
        ) : game ? (
          <>
            {game.phase === "finished" ? (
              <FinishedGame code={code} publicView={publicView} />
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
                    <TownView
                      phase={game.phase}
                      dayNumber={game.dayNumber}
                      publicView={publicView}
                      privateView={privateView}
                      currentPlayerId={gameRead?.currentPlayerId}
                      isMyTurn={attention === "vote"}
                      pendingActionId={actionId}
                      nominationError={nominationError}
                      onOpenRole={() => setActiveView("role")}
                      onAction={(action) => void sendAction(action)}
                    />
                  </div>
                ) : (
                  <div
                    role="tabpanel"
                    id="role-panel"
                    aria-labelledby="role-tab"
                  >
                    <PrivateRoleView
                      phase={game.phase}
                      privateView={privateView}
                      players={publicView?.players ?? []}
                      currentPlayerId={gameRead?.currentPlayerId}
                      canShowRole={canShowRole}
                      busy={Boolean(actionId)}
                      onReveal={revealRole}
                      onHide={() => setRoleVisible(false)}
                      onAction={(action) => void sendAction(action)}
                    />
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
          <section className="section">
            <h2 className="section-title">No game has started</h2>
            <p className="muted">
              {error || "Return to the lobby to wait for the room host."}
            </p>
            <Link href={"/room/" + code} className="btn btn--full">
              Return to lobby
            </Link>
          </section>
        )}
        {game && (
          <p className="site-footer" role="status">
            AI {publicView?.aiEnabled ? "enabled" : "disabled"}
          </p>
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
