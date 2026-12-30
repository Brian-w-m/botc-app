"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Clipboard } from "lucide-react";
import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  BackLink,
  HeaderRow,
} from "@/components/layout/PageLayout";
import { ButtonLink } from "@/components/ui/Button";
import { classNames } from "@/components/ui/classNames";
import { Feedback } from "@/components/ui/Feedback";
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
import a11y from "@/components/ui/Accessibility.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./Play.module.css";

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

  const isVoting = publicView?.nominationStage === "voting";
  return (
    <PageShell inert={roleCheckPending || isRoleIntroductionVisible}>
      <PageHeader sticky compact={isVoting}>
        <HeaderRow>
          <BackLink href={"/room/" + code}>← Room</BackLink>
          <ButtonLink
            href={"/room/" + code + "/script"}
            variant="secondary"
            size="small"
          >
            <BookOpen size={18} aria-hidden="true" />
            {isOpening
              ? "Script"
              : getScriptOption(game?.rulesetId ?? gameRead?.rulesetId).name}
            {!isOpening && (
              <span className={a11y["visually-hidden"]}> script</span>
            )}
          </ButtonLink>
        </HeaderRow>
        <div className={classNames(flow.row, styles["header-status"])}>
          <div>
            <PageTitle>{isOpening ? "\u00a0" : getPageTitle(game)}</PageTitle>
            {game?.phase === "day" && publicView && (
              <p className={styles.stage}>
                <GameStage publicView={publicView} />
              </p>
            )}
          </div>
          {code && (
            <button
              type="button"
              className={classNames(styles.invite, isVoting && styles.compact)}
              onClick={() => void copyInviteLink()}
            >
              <span className={text.eyebrow} aria-live="polite">
                {copied ? "Copied" : "Room code"}
              </span>
              <span className={styles.value}>
                {code}
                {copied ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <Clipboard size={18} aria-hidden="true" />
                )}
              </span>
              <span className={a11y["visually-hidden"]}>Copy invite link</span>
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
      </PageHeader>
      <PageContent narrow>
        {!token ? (
          <section className={flow.section}>
            <h2 className={text.heading}>Choose your seat</h2>
            {error && <Feedback role="alert">{error}</Feedback>}
            <SavedSeatPicker
              code={code}
              embedded
              onSelected={() => {
                setLoading(true);
                setToken(getPlayerSession(code));
              }}
            />
            <ButtonLink
              href={"/room/" + code}
              variant="secondary"
              fullWidth
              className={styles["return-to-room"]}
            >
              Return to room
            </ButtonLink>
          </section>
        ) : loading && !game ? (
          <p className={flow.section} role="status">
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
                  className={classNames(
                    styles.tabs,
                    isVoting && styles.compact,
                  )}
                >
                  <button
                    role="tab"
                    id="town-tab"
                    aria-controls="town-panel"
                    aria-selected={activeView === "town"}
                    className={styles.tab}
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
                    className={styles.tab}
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
                    className={flow.stack}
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
              <Feedback role="alert" className={styles.feedback}>
                {botTurnError} Retrying…
              </Feedback>
            )}
            {error && (
              <Feedback role="alert" className={styles.feedback}>
                {error}
              </Feedback>
            )}
          </>
        ) : (
          <section className={flow.section}>
            <h2 className={text.heading}>No game has started</h2>
            <p className={text.muted}>
              {error || "Return to the lobby to wait for the room host."}
            </p>
            <ButtonLink href={"/room/" + code} fullWidth>
              Return to lobby
            </ButtonLink>
          </section>
        )}
        {game && (
          <p className={text.footer} role="status">
            AI {publicView?.aiEnabled ? "enabled" : "disabled"}
          </p>
        )}
      </PageContent>
      {isRoleIntroductionVisible && privateView && (
        <PrivateRolePanel
          privateView={privateView}
          onAcknowledgeRole={acknowledgeRole}
        />
      )}
    </PageShell>
  );
}
