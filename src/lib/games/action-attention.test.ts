import { describe, expect, it } from "vitest";
import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import { getActionAttention } from "./action-attention";

const privateView = (commandType: string): PlayerPrivateView => ({
  role: { id: "role", name: "Role", team: "Townsfolk", ability: "" },
  mayActAtNight: false,
  information: [],
  prompt: null,
  actions: [{ id: commandType, label: "Act", command: { type: commandType } }],
});

const votingView = (currentVoterId: string): PublicGameView => ({
  headline: "Vote",
  aiEnabled: false,
  players: [],
  notices: [],
  currentNomination: null,
  nominationStage: "voting",
  currentVoter: { playerId: currentVoterId, displayName: "Player" },
});

describe("action attention", () => {
  it("signals a private night choice without using the role or action name", () => {
    expect(
      getActionAttention({
        phase: "night",
        privateView: privateView("NIGHT_CHOOSE"),
        playerId: "player-1",
        hasUnreadInformation: false,
      }),
    ).toBe("private");
  });

  it("does not treat an optional day ability as an urgent action", () => {
    expect(
      getActionAttention({
        phase: "day",
        privateView: privateView("SLAYER_SHOT"),
        playerId: "player-1",
        hasUnreadInformation: false,
      }),
    ).toBeNull();
  });

  it("signals only the current voter and prioritizes a short vote window", () => {
    const common = {
      phase: "day",
      privateView: privateView("VOTE"),
      publicView: votingView("player-1"),
      hasUnreadInformation: true,
    };
    expect(getActionAttention({ ...common, playerId: "player-1" })).toBe("vote");
    expect(getActionAttention({ ...common, playerId: "player-2" })).toBe("private");
  });
});
