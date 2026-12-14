import type { PublicGameView } from "@/domain/game/types";

export function getRoundTableVote(publicView?: PublicGameView) {
  if (publicView?.nominationStage !== "voting" || !publicView.currentNomination)
    return undefined;
  const nomination = publicView.currentNomination;
  return {
    orderPlayerIds: nomination.voteOrderPlayerIds ?? [],
    raisedPlayerIds: nomination.ballots.map((ballot) => ballot.playerId),
    seatsPassed: nomination.seatsPassed ?? 0,
    eligibleSeats: nomination.eligibleSeats ?? 0,
    votesFor: nomination.votesFor ?? 0,
    votesLocked: nomination.votesLocked ?? 0,
    votesNeeded:
      publicView.votesRequiredToLead ?? publicView.votesRequiredForBlock ?? 0,
    currentVoterId: publicView.currentVoter?.playerId,
    nomineeId: nomination.nomineeId,
  };
}

export function getMyVote(publicView?: PublicGameView, playerId?: string) {
  const nomination = publicView?.currentNomination;
  const myVoteSeatIndex =
    nomination?.voteOrderPlayerIds?.findIndex((id) => id === playerId) ?? -1;
  const myHandRaised = Boolean(
    nomination?.ballots.some((ballot) => ballot.playerId === playerId),
  );
  const myVoteLocked =
    publicView?.nominationStage === "voting" &&
    myVoteSeatIndex >= 0 &&
    myVoteSeatIndex < (nomination?.seatsPassed ?? 0);
  return { myVoteSeatIndex, myHandRaised, myVoteLocked };
}
