import { ChevronRight } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { Button } from "@/components/ui/Button";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import RoundTable from "@/components/RoundTable";
import DayPanel from "@/components/game/DayPanel";
import GameLog from "@/components/game/GameLog";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";
import { getHeadlines } from "@/lib/games/public-notice";
import { getRoundTableVote } from "@/lib/games/vote-state";
import surface from "@/components/ui/Surface.module.css";
import text from "@/components/ui/Typography.module.css";
import disclosure from "@/components/ui/Disclosure.module.css";
import flow from "@/components/layout/Flow.module.css";
import a11y from "@/components/ui/Accessibility.module.css";
import styles from "./TownView.module.css";

type Props = {
  phase: string;
  dayNumber: number;
  publicView?: PublicGameView;
  privateView?: PlayerPrivateView | null;
  currentPlayerId?: string;
  isMyTurn: boolean;
  pendingActionId: string;
  nominationError: string;
  onOpenRole: () => void;
  onAction: (action: PlayerPrivateView["actions"][number]) => void;
};

export default function TownView({
  phase,
  dayNumber,
  publicView,
  privateView,
  currentPlayerId,
  isMyTurn,
  pendingActionId,
  nominationError,
  onOpenRole,
  onAction,
}: Props) {
  const dayActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) =>
            action.command.type === "NOMINATE" ||
            action.command.type === "VOTE",
        ) ?? [])
      : [];
  const pendingAction = dayActions.find(({ id }) => id === pendingActionId);
  const roundTableVote = getRoundTableVote(
    publicView,
    pendingAction?.command.type === "VOTE"
      ? {
          playerId: currentPlayerId,
          handUp: pendingAction.command.vote === true,
        }
      : undefined,
  );
  const notices = publicView?.notices ?? [];
  const headlines = getHeadlines(notices, phase);
  const isVoting = publicView?.nominationStage === "voting";
  const block = publicView?.executionBlock ? (
    <section className={surface.panel}>
      <p className={text.eyebrow}>On the block</p>
      <h2 className={text.heading}>{publicView.executionBlock.nomineeName}</h2>
      <p className={text.supportingText}>
        {publicView.executionBlock.votes} votes · a later nominee needs more.
      </p>
    </section>
  ) : publicView?.executionBlockTied ? (
    <p role="status" className={surface.panel}>
      Vote tied. No one on the block.
    </p>
  ) : null;

  return (
    <>
      {!isVoting && notices.length > 0 && (
        <div className={styles.notices}>
          <div role="status">
            <ul>
              {headlines.map((notice) => (
                <PublicNoticeItem key={notice} notice={notice} />
              ))}
            </ul>
          </div>
          <details key={phase + dayNumber}>
            <summary
              className={classNames(disclosure.summary, disclosure.compact)}
            >
              Game log
            </summary>
            <GameLog notices={notices} dayNumber={dayNumber} />
          </details>
        </div>
      )}
      {!isVoting && block}
      {phase === "night" ? (
        <Button type="button" fullWidth onClick={onOpenRole}>
          Check My role to see if you have a night action.
          <ChevronRight size={20} className={styles.arrow} aria-hidden="true" />
        </Button>
      ) : (
        <DayPanel
          publicView={publicView}
          currentPlayerId={currentPlayerId}
          dayActions={dayActions}
          isMyTurn={isMyTurn}
          pendingActionId={pendingActionId}
          nominationError={nominationError}
          onAction={onAction}
        />
      )}

      {isVoting && block}

      <section className={flow.section}>
        <h2 className={a11y.visuallyHidden}>Around the table</h2>
        <RoundTable
          players={publicView?.players ?? []}
          currentPlayerId={currentPlayerId}
          vote={roundTableVote}
        />
      </section>
    </>
  );
}
