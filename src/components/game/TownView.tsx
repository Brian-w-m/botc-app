import { ChevronRight } from "lucide-react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import RoundTable from "@/components/RoundTable";
import TitleWithInfo from "@/components/TitleWithInfo";
import DayPanel from "@/components/game/DayPanel";
import GameLog from "@/components/game/GameLog";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";
import { getHeadlines } from "@/lib/games/public-notice";
import { getRoundTableVote } from "@/lib/games/vote-state";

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
  const roundTableVote = getRoundTableVote(publicView);
  const notices = publicView?.notices ?? [];
  const headlines = getHeadlines(notices, phase);
  const isNews = phase === "day" && publicView?.dayStage === "discussion";
  const isVoting = publicView?.nominationStage === "voting";
  const block = publicView?.executionBlock ? (
    <section className="panel">
      <p className="eyebrow">On the block</p>
      <h2 className="section-title">{publicView.executionBlock.nomineeName}</h2>
      <p className="muted small" style={{ margin: 0 }}>
        {publicView.executionBlock.votes} votes · a later nominee needs more.
      </p>
    </section>
  ) : publicView?.executionBlockTied ? (
    <p role="status" className="panel">
      Vote tied. No one on the block.
    </p>
  ) : null;

  return (
    <>
      {!isVoting && notices.length > 0 && (
        <div className={"town-notice" + (isNews ? " town-notice--new" : "")}>
          <div role="status">
            <ul className="log">
              {headlines.map((notice) => (
                <PublicNoticeItem key={notice} notice={notice} />
              ))}
            </ul>
          </div>
          <details key={phase + dayNumber}>
            <summary className="event-summary town-notice__toggle">
              Game log
            </summary>
            <GameLog notices={notices} dayNumber={dayNumber} />
          </details>
        </div>
      )}
      {!isVoting && block}
      {phase === "night" ? (
        <button type="button" className="btn btn--full" onClick={onOpenRole}>
          Check My role to see if you have a night action.
          <ChevronRight size={20} className="flex-none" aria-hidden="true" />
        </button>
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

      <section className="section">
        <TitleWithInfo
          title="Around the table"
          infoLabel="About seating"
          info="Seats run clockwise from the top. Votes are counted in the same direction."
        />
        <RoundTable
          players={publicView?.players ?? []}
          currentPlayerId={currentPlayerId}
          highlightedPlayerId={publicView?.highlightedPlayerId}
          vote={roundTableVote}
        />
      </section>
    </>
  );
}
