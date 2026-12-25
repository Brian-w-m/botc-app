import { CircleAlert } from "lucide-react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import RoundTable from "@/components/RoundTable";
import TitleWithInfo from "@/components/TitleWithInfo";
import DayPanel from "@/components/game/DayPanel";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";
import { formatPublicNotice } from "@/lib/games/public-notice";
import { getRoundTableVote } from "@/lib/games/vote-state";

type Props = {
  phase: string;
  publicView?: PublicGameView;
  privateView?: PlayerPrivateView | null;
  currentPlayerId?: string;
  isMyTurn: boolean;
  pendingActionId: string;
  nominationError: string;
  onAction: (action: PlayerPrivateView["actions"][number]) => void;
};

export default function TownView({
  phase,
  publicView,
  privateView,
  currentPlayerId,
  isMyTurn,
  pendingActionId,
  nominationError,
  onAction,
}: Props) {
  const dayActions =
    phase === "day"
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
  const roundTableVote = getRoundTableVote(publicView);
  const latestNotice = publicView?.notices.at(-1);
  const latestEvent = latestNotice ? formatPublicNotice(latestNotice) : null;

  return (
    <>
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
            <ul className="event-list" aria-label="Events, newest first">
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
      {phase === "night" ? (
        <section className="panel panel--now night-alert">
          <CircleAlert size={24} aria-hidden="true" />
          <p>Check My role to see if you have a night action.</p>
        </section>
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

      {publicView?.executionBlock && (
        <section className="panel">
          <span className="status status--accent">On the block</span>
          <h2 className="section-title" style={{ marginTop: 10 }}>
            {publicView.executionBlock.nomineeName}
          </h2>
          <p className="muted">
            {publicView.executionBlock.votes} votes · a later nominee needs
            more.
          </p>
        </section>
      )}
      {publicView?.executionBlockTied && (
        <p role="status" className="panel">
          Vote tied. No one on the block.
        </p>
      )}

      <section className="panel">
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
