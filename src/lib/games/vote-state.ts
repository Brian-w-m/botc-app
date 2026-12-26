import type { PublicGameView } from "@/domain/game/types";

type PendingVote = { playerId?: string; handUp: boolean };

export function getRoundTableVote(
  publicView?: PublicGameView,
  pendingVote?: PendingVote,
) {
  const nomination = publicView?.currentNomination;
  const counting = publicView?.nominationStage === "voting";
  if (
    !nomination ||
    (!counting && publicView.nominationStage !== "vote-countdown")
  )
    return undefined;
  const orderPlayerIds = nomination.voteOrderPlayerIds ?? [];
  const raisedPlayerIds = nomination.ballots
    .map((ballot) => ballot.playerId)
    .filter((id) => id !== pendingVote?.playerId || pendingVote.handUp);
  if (
    pendingVote?.playerId &&
    pendingVote.handUp &&
    !raisedPlayerIds.includes(pendingVote.playerId)
  )
    raisedPlayerIds.push(pendingVote.playerId);
  // A ghost's vote is spent once counted, but their hand stays up.
  const voterIds = orderPlayerIds.filter((id) => {
    const player = publicView.players.find((candidate) => candidate.id === id);
    return (
      player?.alive || player?.hasGhostVote || raisedPlayerIds.includes(id)
    );
  });
  return {
    counting,
    orderPlayerIds,
    voterIds,
    raisedPlayerIds,
    seatsPassed: nomination.seatsPassed ?? 0,
    votesNeeded:
      publicView.votesRequiredToLead ?? publicView.votesRequiredForBlock ?? 0,
    currentVoterId: publicView.currentVoter?.playerId,
    nomineeId: nomination.nomineeId,
    nomineeName: nomination.nomineeName,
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
