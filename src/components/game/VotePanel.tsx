import { Check, LoaderCircle } from "lucide-react";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import { getMyVote } from "@/lib/games/vote-state";

type Action = PlayerPrivateView["actions"][number];

type Props = {
  publicView: PublicGameView;
  currentPlayerId?: string;
  voteActions: Action[];
  isMyTurn: boolean;
  pendingActionId: string;
  onAction: (action: Action) => void;
};

export default function VotePanel({
  publicView,
  currentPlayerId,
  voteActions,
  isMyTurn,
  pendingActionId,
  onAction,
}: Props) {
  const { myVoteSeatIndex, myHandRaised, myVoteLocked } = getMyVote(
    publicView,
    currentPlayerId,
  );

  return (
    <div
      className={
        "vote-actions vote-actions--compact" +
        (isMyTurn ? " vote-actions--urgent" : "")
      }
    >
      <p className="eyebrow">Your vote</p>
      {myVoteLocked && (
        <p className="vote-actions__status" role="status">
          Locked: <strong>{myHandRaised ? "yes" : "no"}</strong>
        </p>
      )}
      {!myVoteLocked && myVoteSeatIndex >= 0 && (
        <p className="vote-actions__status" role="status">
          {myHandRaised && (
            <Check className="mr-1 inline" size={18} aria-hidden="true" />
          )}
          Your hand is <strong>{myHandRaised ? "up" : "down"}</strong>.{" "}
          {isMyTurn
            ? "Your seat is being counted now."
            : "You can change it until your seat passes."}
        </p>
      )}
      {voteActions.length > 0 ? (
        <div className="vote-actions__buttons">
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
              {pendingActionId === action.id && (
                <LoaderCircle className="animate-spin" size={18} />
              )}
              {action.label}
            </button>
          ))}
        </div>
      ) : (
        !myVoteLocked &&
        myVoteSeatIndex < 0 && (
          <p className="muted">You have no vote available in this round.</p>
        )
      )}
      {voteActions.length > 0 &&
        publicView.players.find((player) => player.id === currentPlayerId)
          ?.alive === false && (
          <p className="muted small vote-actions__hint">
            You get one vote while dead. It’s only used if your hand is up when
            your seat is counted.
          </p>
        )}
    </div>
  );
}
