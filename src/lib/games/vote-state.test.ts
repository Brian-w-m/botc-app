import { describe, expect, it } from "vitest";
import type { PublicGameView } from "@/domain/game/types";
import { getMyVote, getRoundTableVote } from "./vote-state";

const nomination: NonNullable<PublicGameView["currentNomination"]> = {
  nomineeId: "bea",
  nomineeName: "Bea",
  votesFor: 1,
  voteOrderPlayerIds: ["cal", "alex", "bea"],
  votesLocked: 1,
  eligibleSeats: 3,
  seatsPassed: 1,
  ballots: [{ playerId: "cal", displayName: "Cal", vote: true }],
};

const view = (overrides: Partial<PublicGameView> = {}): PublicGameView => ({
  headline: "Vote",
  aiEnabled: false,
  players: [],
  notices: [],
  nominationStage: "voting",
  currentNomination: nomination,
  currentVoter: { playerId: "alex", displayName: "Alex" },
  votesRequiredForBlock: 2,
  ...overrides,
});

describe("round table vote", () => {
  it("describes the vote in progress", () => {
    expect(getRoundTableVote(view())).toEqual({
      orderPlayerIds: ["cal", "alex", "bea"],
      raisedPlayerIds: ["cal"],
      seatsPassed: 1,
      eligibleSeats: 3,
      votesFor: 1,
      votesLocked: 1,
      votesNeeded: 2,
      currentVoterId: "alex",
      nomineeId: "bea",
    });
  });

  it("needs enough votes to beat the player already on the block", () => {
    expect(getRoundTableVote(view({ votesRequiredToLead: 4 }))?.votesNeeded).toBe(4);
  });

  it("is absent unless a nomination is being voted on", () => {
    expect(getRoundTableVote(undefined)).toBeUndefined();
    expect(getRoundTableVote(view({ currentNomination: null }))).toBeUndefined();
    expect(getRoundTableVote(view({ nominationStage: "vote-countdown" }))).toBeUndefined();
  });
});

describe("my vote", () => {
  it("locks a seat once the count has passed it", () => {
    expect(getMyVote(view(), "cal")).toEqual({
      myVoteSeatIndex: 0,
      myHandRaised: true,
      myVoteLocked: true,
    });
  });

  it("stays open for the seat being counted now", () => {
    expect(getMyVote(view(), "alex")).toEqual({
      myVoteSeatIndex: 1,
      myHandRaised: false,
      myVoteLocked: false,
    });
  });

  it("does not lock any seat before voting starts", () => {
    expect(getMyVote(view({ nominationStage: "vote-countdown" }), "cal").myVoteLocked).toBe(false);
  });

  it("has no seat for a player who cannot vote in this round", () => {
    expect(getMyVote(view(), "dee")).toEqual({
      myVoteSeatIndex: -1,
      myHandRaised: false,
      myVoteLocked: false,
    });
    expect(getMyVote(undefined, "cal").myVoteSeatIndex).toBe(-1);
  });
});
