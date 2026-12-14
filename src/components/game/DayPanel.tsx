import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/ActionChoices";
import VotePanel from "@/components/game/VotePanel";

type Action = PlayerPrivateView["actions"][number];

type Props = {
  dayNumber: number;
  publicView?: PublicGameView;
  currentPlayerId?: string;
  dayActions: Action[];
  discussionClock: string;
  nominationClock: string;
  voteCountdownSeconds: number | null;
  isMyTurn: boolean;
  pendingActionId: string;
  nominationError: string;
  onAction: (action: Action) => void;
};

export default function DayPanel({
  dayNumber,
  publicView,
  currentPlayerId,
  dayActions,
  discussionClock,
  nominationClock,
  voteCountdownSeconds,
  isMyTurn,
  pendingActionId,
  nominationError,
  onAction,
}: Props) {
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
  const voteSeats = publicView?.currentNomination?.eligibleSeats ?? 0;
  const votesPassed = publicView?.currentNomination?.seatsPassed ?? 0;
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
    <section
      className={
        "panel panel--now" +
        (publicView?.nominationStage === "voting" ? " panel--voting" : "")
      }
    >
      {publicView?.nominationStage !== "voting" && (
        <span className="ribbon">Day {dayNumber}</span>
      )}
      {publicView?.nominationStage === "voting" &&
      publicView.currentNomination ? (
        <div className="vote-panel__heading">
          <div>
            <p className="eyebrow">Vote in progress</p>
            <h2 className="section-title">
              Voting on {publicView.currentNomination.nomineeName}
            </h2>
            <p className="section-subtitle">
              {votesPassed}/{voteSeats} seats counted ·{" "}
              {publicView.currentVoter?.displayName ?? "Next seat"} now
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
        <VotePanel
          publicView={publicView}
          currentPlayerId={currentPlayerId}
          voteActions={voteActions}
          isMyTurn={isMyTurn}
          pendingActionId={pendingActionId}
          onAction={onAction}
        />
      )}
      {publicView?.currentNomination && (
        <div
          className={
            publicView.nominationStage === "voting" ? "vote-panel__body" : ""
          }
          style={{
            marginTop: publicView.nominationStage === "voting" ? 8 : 16,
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
                {publicView.currentNomination.nominatorName ?? "A player"} →{" "}
                {publicView.currentNomination.nomineeName}
              </p>
            </>
          )}
          {publicView.nominationStage === "accusation-defense" && (
            <p className="muted">
              The nominator can make an accusation and the nominee can respond.
              This timer is a suggestion; the host starts the vote when everyone
              is ready.
            </p>
          )}
          {publicView.nominationStage === "vote-countdown" && (
            <p className="muted">
              Voting starts when the five-second buffer ends. You can raise or
              lower your hand now.
            </p>
          )}
        </div>
      )}
      {publicView?.nominationStage === "vote-countdown" &&
        voteActions.length > 0 && (
          <div className="stack vote-actions" style={{ marginTop: 18 }}>
            {voteActions.map((action) => (
              <button
                key={action.id}
                onClick={() => onAction(action)}
                disabled={Boolean(pendingActionId)}
                className={
                  "btn btn--full" +
                  (action.command.vote === false ? " btn--secondary" : "")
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
            onAction={onAction}
            busy={Boolean(pendingActionId)}
            label="Nominate a player"
          />
          {nominationError && (
            <p role="alert" className="alert" style={{ marginTop: 12 }}>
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
                onClick={() => onAction(action)}
                disabled={Boolean(pendingActionId)}
                className="btn btn--secondary btn--full"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
