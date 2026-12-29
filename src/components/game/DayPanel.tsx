import { classNames } from "@/components/ui/classNames";
import { Button } from "@/components/ui/Button";
import { Feedback } from "@/components/ui/Feedback";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/game/ActionChoices";
import VotePanel from "@/components/game/VotePanel";
import VoteTimer from "@/components/game/VoteTimer";
import text from "@/components/ui/Typography.module.css";
import flow from "@/components/layout/Flow.module.css";
import surface from "@/components/ui/Surface.module.css";
import styles from "./DayPanel.module.css";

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
  const voteSeats = publicView?.currentNomination?.eligibleSeats ?? 0;
  const votesPassed = publicView?.currentNomination?.seatsPassed ?? 0;
  if (publicView?.dayStage === "discussion")
    return <p className={text.muted}>Nominations open when the timer ends.</p>;
  if (!publicView?.currentNomination && nominationActions.length === 0)
    return null;

  return (
    <section
      className={
        !publicView?.currentNomination
          ? flow.section
          : publicView.nominationStage === "voting"
            ? styles.voting
            : surface.panel
      }
    >
      {publicView?.nominationStage === "voting" &&
      publicView.currentNomination ? (
        <div className={styles.heading}>
          <div>
            <h2 className={classNames(text.heading, styles.title)}>
              Voting on {publicView.currentNomination.nomineeName}
            </h2>
            <p className={text.subtitle}>
              {votesPassed}/{voteSeats} seats counted ·{" "}
              {publicView.currentVoter?.displayName ?? "Next seat"} now
            </p>
          </div>
          {publicView.voteTurnEndsAt ? (
            <VoteTimer deadline={publicView.voteTurnEndsAt} />
          ) : null}
        </div>
      ) : null}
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
            publicView.nominationStage === "voting" ? styles.details : undefined
          }
        >
          {publicView.nominationStage !== "voting" && (
            <>
              <p className={text.eyebrow}>Current nomination</p>
              <p className={classNames(text.lead, styles.nomination)}>
                {publicView.currentNomination.nominatorName ?? "A player"} →{" "}
                {publicView.currentNomination.nomineeName}
              </p>
            </>
          )}
          {publicView.nominationStage === "accusation-defense" && (
            <p className={text.muted}>
              The nominator can make an accusation and the nominee can respond.
            </p>
          )}
          {publicView.nominationStage === "vote-countdown" && (
            <p className={text.muted}>You can raise or lower your hand now.</p>
          )}
        </div>
      )}
      {publicView?.nominationStage === "vote-countdown" &&
        voteActions.length > 0 && (
          <div className={classNames(flow.stack, styles["countdown-actions"])}>
            {voteActions.map((action) => (
              <Button
                key={action.id}
                onClick={() => onAction(action)}
                disabled={Boolean(pendingActionId)}
                variant={
                  action.command.vote === false ? "secondary" : "primary"
                }
                fullWidth
              >
                {action.label}
              </Button>
            ))}
          </div>
        )}
      {nominationActions.length > 0 && (
        <div>
          <ActionChoices
            actions={nominationActions}
            players={publicView?.players ?? []}
            onAction={onAction}
            busy={Boolean(pendingActionId)}
            label="Nominate a player"
          />
          {nominationError && (
            <Feedback role="alert" className={styles.error}>
              {nominationError}
            </Feedback>
          )}
        </div>
      )}
    </section>
  );
}
