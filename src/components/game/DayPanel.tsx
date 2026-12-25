import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/game/ActionChoices";
import Countdown from "@/components/game/Countdown";
import TitleWithInfo from "@/components/TitleWithInfo";
import VotePanel from "@/components/game/VotePanel";
import VoteTimer from "@/components/game/VoteTimer";

type Action = PlayerPrivateView["actions"][number];

type Props = {
  publicView?: PublicGameView;
  currentPlayerId?: string;
  dayActions: Action[];
  isMyTurn: boolean;
  pendingActionId: string;
  nominationError: string;
  onAction: (action: Action) => void;
};

export default function DayPanel({
  publicView,
  currentPlayerId,
  dayActions,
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
    publicView?.dayStage === "discussion" ? (
      <>
        Discussion · <Countdown deadline={publicView.discussionEndsAt} />
      </>
    ) : publicView?.nominationStage === "accusation-defense" ? (
      <>
        Accusation and defence ·{" "}
        <Countdown deadline={publicView.nominationEndsAt} />
      </>
    ) : publicView?.nominationStage === "vote-countdown" ? (
      <>
        Vote begins · <Countdown deadline={publicView.nominationEndsAt} />
      </>
    ) : publicView?.nominationStage === "voting" ? (
      "Vote in progress"
    ) : (
      "Nominations open"
    );

  return (
    <section
      className={
        "panel panel--now" +
        (publicView?.nominationStage === "voting" ? " panel--voting" : "")
      }
    >
      {publicView?.nominationStage === "voting" &&
      publicView.currentNomination ? (
        <div className="vote-panel__heading">
          <div>
            <h2 className="section-title">
              Voting on {publicView.currentNomination.nomineeName}
            </h2>
            <p className="section-subtitle">
              {votesPassed}/{voteSeats} seats counted ·{" "}
              {publicView.currentVoter?.displayName ?? "Next seat"} now
            </p>
          </div>
          {publicView.voteTurnEndsAt ? (
            <VoteTimer deadline={publicView.voteTurnEndsAt} />
          ) : null}
        </div>
      ) : publicView?.dayStage === "discussion" ? (
        <TitleWithInfo
          title={dayTitle}
          infoLabel="About discussion"
          info="Nominations open when the timer ends."
        />
      ) : publicView?.nominationStage === "accusation-defense" ? (
        <TitleWithInfo
          title={dayTitle}
          infoLabel="About accusation and defence"
          info="The nominator can make an accusation and the nominee can respond."
        />
      ) : (
        <h2 className="section-title">{dayTitle}</h2>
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
          {publicView.nominationStage === "vote-countdown" && (
            <p className="muted">You can raise or lower your hand now.</p>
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
