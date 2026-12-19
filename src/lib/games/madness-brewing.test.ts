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
  it("describes the Fortune Teller's good-player red herring", () => {
    expect(madnessBrewingRoles.find((role) => role.id === "fortune-teller")?.ability).toBe(
      "Each night, choose 2 players: you learn if either is a Demon. One good player (the Red Herring) registers as a Demon to you.",
    );
  });

  it("gives the Lunatic two in-play and one out-of-play bluff, never Lunatic or Drunk", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `p${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initial = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["baron", "imp", "drunk", "lunatic", "recluse", "noble", "empath", "fortune-teller"],
    });
    const secret = initial.secretState as unknown as {
      players: Array<{ realRole: string; role: string; info: string[] }>;
    };
    const lunatic = secret.players.find(({ realRole }) => realRole === "lunatic")!;
    const bluffLine = lunatic.info.find((line) => line.includes("Possible bluffs:"))!;
    const bluffNames = bluffLine.match(/Possible bluffs: (.+)\.$/)![1].split(", ");
    const bluffIds = bluffNames.map((name) => madnessBrewingRoles.find((role) => role.name === name)!.id);
    const inPlay = new Set(secret.players.map(({ realRole, role }) => (realRole === "drunk" ? role : realRole)));

    expect(bluffIds).toHaveLength(3);
    expect(bluffIds.filter((id) => inPlay.has(id))).toHaveLength(2);
    expect(bluffIds.filter((id) => !inPlay.has(id))).toHaveLength(1);
    expect(bluffIds).not.toContain("lunatic");
    expect(bluffIds).not.toContain("drunk");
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

  it("assigns one permanent good-player red herring in Madness Brewing", () => {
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
      players: Array<{ redHerring: boolean; team: string }>;
    };
    const redHerrings = secret.players.filter((player) => player.redHerring);
    expect(redHerrings).toHaveLength(1);
    expect(["Townsfolk", "Outsider"]).toContain(redHerrings[0].team);
  });

  it("wakes first-night roles even when the script order omits them", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `p${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initial = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["fortune-teller", "empath", "seamstress", "noble", "oracle", "drunk", "poisoner", "imp"],
    });
    const secret = initial.secretState as unknown as {
      current: { kind: string } | null;
      queue: Array<{ kind: string }>;
    };
    const queuedRoles = [secret.current?.kind, ...secret.queue.map(({ kind }) => kind)];

    expect(queuedRoles).toEqual(expect.arrayContaining(["fortune-teller", "empath", "seamstress"]));
    expect(queuedRoles).not.toContain("oracle");
  });

  it("prevents an Imp star pass when the Monk protects the Imp", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `m${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["imp", "monk", "empath", "noble", "oracle", "saint", "poisoner", "ravenkeeper"],
    });
    const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
      players: Array<{ id: string; realRole: string; team: string; alive: boolean }>;
      firstNight: boolean;
      nightPicks: Record<string, string[]>;
      current: { playerId: string; kind: string };
      queue: Array<{ playerId: string; kind: string }>;
    };
    const imp = secret.players.find((player) => player.realRole === "imp")!;
    const monk = secret.players.find((player) => player.realRole === "monk")!;
    secret.firstNight = false;
    secret.nightPicks[monk.id] = [imp.id];
    secret.current = { playerId: imp.id, kind: "imp" };
    secret.queue = [];

    const result = madnessBrewing.applyCommand(
      { ...initialized, secretState: secret as unknown as JsonValue },
      { id: imp.id, displayName: "Demon", isHost: false },
      { type: "NIGHT_CHOOSE", targetPlayerId: imp.id },
      () => 0,
    );
    const updated = JSON.parse(JSON.stringify(result.state.secretState)) as typeof secret;
    expect(updated.players.find((player) => player.id === imp.id)?.alive).toBe(true);
  });

  it("allows a Mayor attack to redirect to a dead player without causing another death", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `r${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["imp", "mayor", "empath", "noble", "oracle", "saint", "poisoner", "ravenkeeper"],
    });
    const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
      players: Array<{ id: string; realRole: string; alive: boolean }>;
      current: { playerId: string; kind: string };
      queue: Array<{ playerId: string; kind: string }>;
      winner: string | null;
    };
    const imp = secret.players.find((player) => player.realRole === "imp")!;
    const mayor = secret.players.find((player) => player.realRole === "mayor")!;
    const deadPlayer = secret.players.find((player) => player.realRole === "empath")!;
    deadPlayer.alive = false;
    secret.current = { playerId: imp.id, kind: "imp" };
    secret.queue = [];

    const result = madnessBrewing.applyCommand(
      { ...initialized, secretState: secret as unknown as JsonValue },
      { id: imp.id, displayName: "Demon", isHost: false },
      { type: "NIGHT_CHOOSE", targetPlayerId: mayor.id },
      () => 0,
      { mayorRedirectTargetId: deadPlayer.id },
    );
    const updated = JSON.parse(JSON.stringify(result.state.secretState)) as typeof secret;
    expect(updated.players.find((player) => player.id === mayor.id)?.alive).toBe(true);
    expect(updated.players.find((player) => player.id === deadPlayer.id)?.alive).toBe(false);
    expect(updated.winner).toBeNull();
  });

  it.each([
    {
      demonRole: "imp",
      roleLineup: ["imp", "empath", "poisoner", "noble", "librarian", "saint", "monk", "oracle"],
      poisonPersists: false,
    },
    {
      demonRole: "vigormortis",
      roleLineup: ["vigormortis", "noble", "librarian", "empath", "fortune-teller", "oracle", "monk", "poisoner"],
      poisonPersists: true,
    },
  ])(
    "clears Poisoner poison on death unless Vigormortis preserves the ability ($demonRole)",
    ({ demonRole, roleLineup, poisonPersists }) => {
      const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
        id: `p${index}`,
        displayName: `Player ${index}`,
        isHost: index === 0,
        isBot: false,
      }));
      const initialized = madnessBrewing.createInitialState(participants, () => 0, { roleLineup });
      const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
        players: Array<{ id: string; realRole: string; alive: boolean; poisoned: boolean; poisonedBy?: string }>;
        firstNight: boolean;
        current: { playerId: string; kind: string };
        queue: Array<{ playerId: string; kind: string }>;
        nightPicks: Record<string, string[]>;
      };
      const poisoner = secret.players.find((player) => player.realRole === "poisoner")!;
      const demon = secret.players.find((player) => player.realRole === demonRole)!;
      const target = secret.players.find((player) => player.realRole === "empath")!;
      secret.firstNight = false;
      secret.current = { playerId: poisoner.id, kind: "poisoner" };
      secret.queue = [{ playerId: demon.id, kind: demonRole }];

      const poisoned = madnessBrewing.applyCommand(
        { ...initialized, secretState: secret as unknown as JsonValue },
        { id: poisoner.id, displayName: "Poisoner", isHost: false },
        { type: "NIGHT_CHOOSE", targetPlayerId: target.id },
        () => 0,
      );
      const beforeAttack = JSON.parse(JSON.stringify(poisoned.state.secretState)) as typeof secret;
      const killed = madnessBrewing.applyCommand(
        { ...poisoned.state, secretState: beforeAttack as unknown as JsonValue },
        { id: demon.id, displayName: "Demon", isHost: false },
        { type: "NIGHT_CHOOSE", targetPlayerId: poisoner.id },
        () => 0,
      );
      const updated = JSON.parse(JSON.stringify(killed.state.secretState)) as typeof secret;
      expect(updated.players.find((player) => player.id === poisoner.id)?.alive).toBe(false);
      expect(updated.players.find((player) => player.id === target.id)?.poisoned).toBe(poisonPersists);
    },
  );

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

  it("moves the Fang Gu to the first Outsider it kills", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `f${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["fang-gu", "noble", "empath", "oracle", "monk", "drunk", "saint", "poisoner"],
    });
    const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
      players: Array<{ id: string; realRole: string; role: string; team: string; alive: boolean }>;
      current: { playerId: string; kind: string };
      queue: Array<{ playerId: string; kind: string }>;
      firstNight: boolean;
      fangGuJumped: boolean;
    };
    const fangGu = secret.players.find(({ realRole }) => realRole === "fang-gu")!;
    const saint = secret.players.find(({ realRole }) => realRole === "saint")!;
    secret.firstNight = false;
    secret.current = { playerId: fangGu.id, kind: "fang-gu" };
    secret.queue = [];

    const result = madnessBrewing.applyCommand(
      { ...initialized, secretState: secret as unknown as JsonValue },
      { id: fangGu.id, displayName: fangGu.id, isHost: false },
      { type: "NIGHT_CHOOSE", targetPlayerId: saint.id },
      () => 0,
    );
    const updated = JSON.parse(JSON.stringify(result.state.secretState)) as typeof secret;
    expect(updated.players.find(({ id }) => id === fangGu.id)?.alive).toBe(false);
    expect(updated.players.find(({ id }) => id === saint.id)).toMatchObject({
      role: "fang-gu",
      team: "Demon",
      alive: true,
    });
    expect(updated.fangGuJumped).toBe(true);
  });

  it("gives the Marionette a good disguise and seats it beside the Demon", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `m${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initial = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["imp", "marionette", "drunk", "empath", "oracle", "monk", "slayer", "noble"],
      drunkBelievedRole: "librarian",
      marionetteBelievedRole: "fortune-teller",
    });
    const secret = JSON.parse(JSON.stringify(initial.secretState)) as {
      players: Array<{ id: string; realRole: string; role: string; drunkAs?: string }>;
      order: string[];
    };
    const marionette = secret.players.find(({ realRole }) => realRole === "marionette")!;
    const drunk = secret.players.find(({ realRole }) => realRole === "drunk")!;
    const demon = secret.players.find(({ realRole }) => realRole === "imp")!;
    const marionetteIndex = secret.order.indexOf(marionette.id);
    const neighbors = [
      secret.order[(marionetteIndex - 1 + secret.order.length) % secret.order.length],
      secret.order[(marionetteIndex + 1) % secret.order.length],
    ];
    expect(marionette.role).toBe("fortune-teller");
    expect(drunk.drunkAs).toBe("librarian");
    expect(marionette.role).not.toBe(drunk.drunkAs);
    expect(["imp", "marionette", "drunk", "empath", "oracle", "monk", "slayer", "noble"]).not.toContain(
      marionette.role,
    );
    expect(["imp", "marionette", "drunk", "empath", "oracle", "monk", "slayer", "noble"]).not.toContain(drunk.drunkAs);
    expect(neighbors).toContain(demon.id);
  });

  it("uses the Lunatic's selected Demon disguise and forwards its night choice", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `l${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["imp", "poisoner", "lunatic", "noble", "empath", "oracle", "monk", "fortune-teller"],
      lunaticBelievedDemon: "imp",
    });
    const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
      players: Array<{ id: string; name: string; realRole: string; role: string; info: string[] }>;
      firstNight: boolean;
      current: { playerId: string; kind: string } | null;
      queue: Array<{ playerId: string; kind: string }>;
    };
    const lunatic = secret.players.find(({ realRole }) => realRole === "lunatic")!;
    const demon = secret.players.find(({ realRole }) => realRole === "imp")!;
    expect(lunatic.role).toBe("imp");
    expect(secret.current?.kind).not.toBe("lunatic");
    expect(secret.players.find(({ id }) => id === demon.id)?.info).toContain(`${lunatic.name} is the Lunatic.`);

    secret.firstNight = false;
    secret.current = { playerId: lunatic.id, kind: "lunatic" };
    secret.queue = [];
    const target = secret.players.find(({ realRole }) => realRole === "fortune-teller")!;
    const result = madnessBrewing.applyCommand(
      { ...initialized, secretState: secret as unknown as JsonValue },
      { id: lunatic.id, displayName: lunatic.id, isHost: false },
      { type: "NIGHT_CHOOSE", targetPlayerId: target.id },
      () => 0,
    );
    const updated = JSON.parse(JSON.stringify(result.state.secretState)) as typeof secret;
    expect(updated.players.find(({ id }) => id === demon.id)?.info).toContain(`The Lunatic chose ${target.name}.`);
  });

  it("gives the Cannibal the Slayer action after a good Slayer is executed", () => {
    const participants: GameParticipant[] = Array.from({ length: 8 }, (_, index) => ({
      id: `c${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
      isBot: false,
    }));
    const initialized = madnessBrewing.createInitialState(participants, () => 0, {
      roleLineup: ["imp", "poisoner", "cannibal", "noble", "empath", "oracle", "slayer", "drunk"],
    });
    const secret = JSON.parse(JSON.stringify(initialized.secretState)) as {
      players: Array<{
        id: string;
        name: string;
        realRole: string;
        role: string;
        abilityRole?: string;
        alive: boolean;
        onceUsed: boolean;
      }>;
      phase: "day";
      dayStage: "nominations";
      currentNominee: null;
      executedToday: boolean;
      cannibalRole: string;
      notices: string[];
    };
    const cannibal = secret.players.find(({ realRole }) => realRole === "cannibal")!;
    const target = secret.players.find(({ realRole }) => realRole === "imp")!;
    secret.phase = "day";
    secret.dayStage = "nominations";
    secret.currentNominee = null;
    secret.executedToday = false;
    secret.cannibalRole = "slayer";
    cannibal.abilityRole = "slayer";

    const projected = madnessBrewing.projectPrivateState(secret as unknown as JsonValue, cannibal.id);
    expect(projected?.actions.some(({ label }) => label === `Choose ${target.name}`)).toBe(true);
  });
});
