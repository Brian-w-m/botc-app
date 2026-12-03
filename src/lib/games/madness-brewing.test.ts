import { describe, expect, it } from "vitest";
import type { GameParticipant, JsonValue } from "@/domain/game/types";
import {
  generateMadnessBrewingLineupCandidates,
  isValidMadnessBrewingLineup,
  madnessBrewing,
  madnessBrewingRoles,
  madnessBrewingSetupCounts,
} from "@/lib/games/madness-brewing";

describe("Madness Brewing", () => {
  it("defines Fortune Teller without a Trouble Brewing red herring rule", () => {
    expect(madnessBrewingRoles.find((role) => role.id === "fortune-teller")?.ability).toBe(
      "Each night, choose 2 players: you learn if either is a Demon. A good player registers as a Demon to you.",
    );
  });

  it("generates distinct legal lineups for every supported player count", () => {
    for (const playerCount of Object.keys(madnessBrewingSetupCounts).map(Number)) {
      const candidates = generateMadnessBrewingLineupCandidates(playerCount, () => 0, 12);
      expect(candidates.length).toBeGreaterThan(0);
      expect(new Set(candidates.map((lineup) => [...lineup].sort().join(","))).size).toBe(candidates.length);
      for (const lineup of candidates) expect(isValidMadnessBrewingLineup(playerCount, lineup)).toBe(true);
    }
  });

  it("accounts for Baron, Fang Gu, and Vigormortis setup modifiers", () => {
    expect(
      isValidMadnessBrewingLineup(8, ["baron", "fang-gu", "saint", "drunk", "lunatic", "recluse", "noble", "empath"]),
    ).toBe(false);
    expect(
      isValidMadnessBrewingLineup(8, ["fang-gu", "noble", "empath", "oracle", "monk", "drunk", "saint", "poisoner"]),
    ).toBe(true);
    expect(
      isValidMadnessBrewingLineup(8, [
        "vigormortis",
        "noble",
        "librarian",
        "empath",
        "fortune-teller",
        "oracle",
        "monk",
        "poisoner",
      ]),
    ).toBe(true);
    expect(
      isValidMadnessBrewingLineup(8, [
        "vigormortis",
        "noble",
        "librarian",
        "empath",
        "fortune-teller",
        "oracle",
        "monk",
        "baron",
      ]),
    ).toBe(false);
  });

  it("registers as an installable ruleset", () => {
    expect(madnessBrewing.id).toBe("madness-brewing");
    expect(madnessBrewing.minPlayers).toBe(5);
    expect(madnessBrewing.maxPlayers).toBe(15);
  });

  it("does not assign a permanent red herring in Madness Brewing", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `p${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initial = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["fortune-teller", "empath", "slayer", "noble", "oracle", "drunk", "poisoner", "imp"],
    });
    const secret = JSON.parse(JSON.stringify(initial.secretState)) as {
      players: Array<{ redHerring: boolean }>;
    };
    expect(secret.players.every((player) => !player.redHerring)).toBe(true);
  });

  it("lets a Cannibal with the Soldier ability survive a Demon attack unless poisoned", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `c${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["cannibal", "imp", "poisoner", "noble", "librarian", "oracle", "monk", "saint"],
    });

    for (const poisoned of [false, true]) {
      const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
        players: Array<{ id: string; realRole: string; alive: boolean; poisoned: boolean }>;
        cannibalRole: string;
        cannibalPoisoned: boolean;
        current: { playerId: string; kind: string };
        queue: Array<{ playerId: string; kind: string }>;
      };
      const cannibal = secret.players.find((player) => player.realRole === "cannibal")!;
      const demon = secret.players.find((player) => player.realRole === "imp")!;
      secret.cannibalRole = "soldier";
      secret.cannibalPoisoned = poisoned;
      cannibal.poisoned = poisoned;
      secret.current = { playerId: demon.id, kind: "imp" };
      secret.queue = [];
      const attacked = madnessBrewing.applyCommand(
        { ...initialized, secretState: secret as unknown as JsonValue },
        { id: demon.id, displayName: "Demon", isHost: false },
        { type: "NIGHT_CHOOSE", targetPlayerId: cannibal.id },
        () => 0,
      );
      const next = JSON.parse(JSON.stringify(attacked.state.secretState)) as typeof secret;
      expect(next.players.find((player) => player.id === cannibal.id)?.alive).toBe(!poisoned);
    }
  });
});
