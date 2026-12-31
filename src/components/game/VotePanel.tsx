import { Check } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import { getMyVote } from "@/lib/games/vote-state";
import text from "@/components/ui/Typography.module.css";
import styles from "./VotePanel.module.css";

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
    <div className={classNames(styles.actions, isMyTurn && styles.urgent)}>
      <p className={text.eyebrow}>Your vote</p>
      {myVoteLocked && (
        <p className={styles.status} role="status">
          Locked: <strong>{myHandRaised ? "yes" : "no"}</strong>
        </p>
      )}
      {!myVoteLocked && myVoteSeatIndex >= 0 && (
        <p className={styles.status} role="status">
          {myHandRaised && (
            <Check className={styles.check} size={18} aria-hidden="true" />
          )}
          Your hand is <strong>{myHandRaised ? "up" : "down"}</strong>.{" "}
          {isMyTurn
            ? "Your seat is being counted now."
            : "You can change it until your seat passes."}
        </p>
      )}
      {voteActions.length > 0 ? (
        <div className={styles.buttons}>
          {voteActions.map((action) => (
            <Button
              key={action.id}
              onClick={() => onAction(action)}
              disabled={Boolean(pendingActionId)}
              variant={action.command.vote === false ? "secondary" : "primary"}
              fullWidth
              size="compact"
            >
              {pendingActionId === action.id && <Spinner />}
              {action.label}
            </Button>
          ))}
        </div>
      ) : (
        !myVoteLocked &&
        myVoteSeatIndex < 0 && (
          <p className={text.muted}>
            You have no vote available in this round.
          </p>
        )
      )}
      {voteActions.length > 0 &&
        publicView.players.find((player) => player.id === currentPlayerId)
          ?.alive === false && (
          <p className={classNames(text.supportingText, styles.hint)}>
            You get one vote while dead. It’s only used if your hand is up when
            your seat is counted.
          </p>
        )}
    </div>
  );
}
