import { expect, it } from "vitest";
import { createClocktowerScript } from "../clocktower-script";
import type { ClocktowerState } from "../clocktower-state";
import { botActionDueAt, hasBotAction, runNextBotAction, scheduleBotAction } from "../bots";
import type { RoleDefinition } from "../role-definition";
import type { AuthoritativeGameState, StorytellerDecisionOverrides } from "@/domain/game/types";
import { troubleBrewingRoles } from "../trouble-brewing";
import { assassin } from "./assassin";
import { exorcist } from "./exorcist";
import { grandmother } from "./grandmother";
import { cannibal, cannibalHooks } from "./cannibal";
import { innkeeper } from "./innkeeper";
import { minstrel } from "./minstrel";
import { sailor } from "./sailor";
import { courtier } from "./courtier";
import { gambler } from "./gambler";
import { professor } from "./professor";
import { shabaloth } from "./shabaloth";
import { po } from "./po";
import { pacifist } from "./pacifist";
import { tinker } from "./tinker";
import { mastermind } from "./mastermind";
import { godfather } from "./godfather";
import { goon } from "./goon";
import { pukka, pukkaHooks } from "./pukka";
import { zombuul } from "./zombuul";
import { moonchild } from "./moonchild";
import { gossip, gossipHooks } from "./gossip";
import { badMoonRising, badMoonRisingRoles, generateBadMoonRisingLineupCandidates } from "../bad-moon-rising";
import { chambermaid } from "./chambermaid";
import { devilsAdvocate } from "./devils-advocate";
import { fool } from "./fool";
import { teaLady } from "./tea-lady";

const roles = [chambermaid, devilsAdvocate, fool, teaLady, troubleBrewingRoles.find(({ id }) => id === "imp")!];
const { ruleset } = createClocktowerScript({
  id: "role-test",
  version: "1.0.0",
  name: "Role Test",
  minPlayers: 5,
  maxPlayers: 5,
  roles,
  counts: { 5: [3, 0, 1, 1] },
  nightOrder: { first: ["devils-advocate", "chambermaid"], other: ["devils-advocate", "chambermaid"] },
});

const participants = roles.map((_, index) => ({
  id: `p${index}`,
  displayName: `Player ${index}`,
  isHost: index === 0,
}));
const random = () => 0.4;

function secret(game: AuthoritativeGameState) {
  return game.secretState as unknown as ClocktowerState;
}

function playFirstNight(advocatePoisoned = false) {
  const initial = ruleset.createInitialState(participants, random);
  const players = secret(initial).players;
  const find = (role: string) => players.find(({ realRole }) => realRole === role)!;
  const participant = (id: string) => participants.find((player) => player.id === id)!;
  const advocate = find("devils-advocate");
  const foolPlayer = find("fool");
  const maid = find("chambermaid");
  advocate.poisoned = advocatePoisoned;
  const afterShield = ruleset.applyCommand(
    initial,
    participant(advocate.id),
    {
      type: "NIGHT_CHOOSE",
      targetPlayerId: foolPlayer.id,
    },
    random,
  ).state;
  const day = ruleset.applyCommand(
    afterShield,
    participant(maid.id),
    {
      type: "NIGHT_CHOOSE",
      targetPlayerId: advocate.id,
      secondTargetPlayerId: foolPlayer.id,
    },
    random,
  ).state;
  return { day, find, advocate, foolPlayer, maid };
}

it("counts ability wakes and prevents the Advocate from repeating a target", () => {
  const { day, advocate, foolPlayer, maid } = playFirstNight();
  expect(ruleset.projectPrivateState(day.secretState, maid.id)?.information).toContain("Chambermaid (Night 1): 1.");
  secret(day).dayStage = "nominations";
  const night = ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  const player = participants.find(({ id }) => id === advocate.id)!;
  expect(() =>
    ruleset.applyCommand(
      night,
      player,
      {
        type: "NIGHT_CHOOSE",
        targetPlayerId: foolPlayer.id,
      },
      random,
    ),
  ).toThrow("That player is not eligible for this action.");
});

it("applies protection before spending the Fool's ability", () => {
  const { day, find, foolPlayer } = playFirstNight();
  const playerAfter = (game: AuthoritativeGameState) => secret(game).players.find(({ id }) => id === foolPlayer.id)!;
  const executeFool = () => {
    const s = secret(day);
    s.dayStage = "nominations";
    s.executionBlock = foolPlayer.id;
    return ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  expect(playerAfter(executeFool())).toMatchObject({ alive: true, onceUsed: false });
  secret(day).nightPicks = {};
  secret(day).order = ["tea-lady", "fool", "imp", "devils-advocate", "chambermaid"].map((id) => find(id).id);
  expect(playerAfter(executeFool())).toMatchObject({ alive: true, onceUsed: false });
  secret(day).order = ["tea-lady", "imp", "fool", "devils-advocate", "chambermaid"].map((id) => find(id).id);
  expect(playerAfter(executeFool())).toMatchObject({ alive: true, onceUsed: true });
  playerAfter(day).onceUsed = true;
  expect(playerAfter(executeFool()).alive).toBe(false);
});

it("counts a poisoned player who still woke for their own ability", () => {
  const { day, maid } = playFirstNight(true);
  expect(ruleset.projectPrivateState(day.secretState, maid.id)?.information).toContain("Chambermaid (Night 1): 1.");
});

it("prompts the Chambermaid again after an attempt to choose a dead player", () => {
  const initial = ruleset.createInitialState(participants, random);
  const players = secret(initial).players;
  const byRole = (id: string) => players.find(({ realRole }) => realRole === id)!;
  const advocate = participants.find(({ id }) => id === byRole("devils-advocate").id)!;
  const maid = participants.find(({ id }) => id === byRole("chambermaid").id)!;
  const dead = byRole("fool");
  dead.alive = false;
  const night = ruleset.applyCommand(
    initial,
    advocate,
    {
      type: "NIGHT_CHOOSE",
      targetPlayerId: advocate.id,
    },
    random,
  ).state;
  expect(() =>
    ruleset.applyCommand(
      night,
      maid,
      {
        type: "NIGHT_CHOOSE",
        targetPlayerId: advocate.id,
        secondTargetPlayerId: dead.id,
      },
      random,
    ),
  ).toThrow("That player is not eligible for this action.");
  expect(ruleset.projectPrivateState(night.secretState, maid.id)?.actions.length).toBeGreaterThan(0);
});

it("lets the Advocate survive their own execution without announcing the role", () => {
  const { day, advocate } = playFirstNight();
  const s = secret(day);
  s.nightPicks[advocate.id] = [advocate.id];
  s.dayStage = "nominations";
  s.executionBlock = advocate.id;
  s.executionBlockVotes = 3;
  const result = ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(secret(result).players.find(({ id }) => id === advocate.id)?.alive).toBe(true);
  expect(secret(result).notices.at(-1)).toBe(`${advocate.name} is executed with 3 votes and survives.`);
});

it("recalculates Tea Lady protection after a neighboring death or alignment change", () => {
  const { day, find } = playFirstNight();
  const s = secret(day);
  const maid = s.players.find(({ realRole }) => realRole === "chambermaid")!;
  const advocate = s.players.find(({ realRole }) => realRole === "devils-advocate")!;
  const fool = s.players.find(({ realRole }) => realRole === "fool")!;
  s.order = ["tea-lady", "devils-advocate", "chambermaid", "imp", "fool"].map((id) => find(id).id);
  s.nightPicks = {};
  s.dayStage = "nominations";
  s.executionBlock = maid.id;
  const survives = () => {
    const result = ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
    return secret(result).players.find(({ id }) => id === maid.id)?.alive;
  };
  expect(survives()).toBe(false);
  advocate.alive = false;
  expect(survives()).toBe(true);
  fool.team = "Minion";
  expect(survives()).toBe(false);
});

it("does not save a poisoned Fool from execution", () => {
  const { day, find, foolPlayer } = playFirstNight();
  const s = secret(day);
  s.order = ["tea-lady", "imp", "fool", "devils-advocate", "chambermaid"].map((id) => find(id).id);
  s.nightPicks = {};
  s.dayStage = "nominations";
  s.executionBlock = foolPlayer.id;
  s.players.find(({ id }) => id === foolPlayer.id)!.poisoned = true;
  const result = ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(secret(result).players.find(({ id }) => id === foolPlayer.id)?.alive).toBe(false);
});

const interactionRoles = [assassin, exorcist, grandmother, chambermaid, fool, teaLady, roles[4]];
const { ruleset: interactionRules } = createClocktowerScript({
  id: "interaction-test",
  version: "1.0.0",
  name: "Interaction Test",
  minPlayers: 7,
  maxPlayers: 7,
  roles: interactionRoles,
  counts: { 7: [5, 0, 1, 1] },
  nightOrder: {
    first: ["grandmother", "assassin", "exorcist"],
    other: ["exorcist", "imp", "assassin", "chambermaid"],
  },
});

const cannibalGrandmotherRoles = [grandmother, cannibal, chambermaid, fool, teaLady, goon, assassin, roles[4]];
const { ruleset: cannibalGrandmotherRules } = createClocktowerScript({
  id: "cannibal-grandmother-test",
  version: "1.0.0",
  name: "Cannibal Grandmother Test",
  minPlayers: 8,
  maxPlayers: 8,
  roles: cannibalGrandmotherRoles,
  counts: { 8: [5, 1, 1, 1] },
  apparentRole: (s, p) => (p.realRole === "cannibal" && s.cannibalRole ? s.cannibalRole : p.realRole),
  nightOrder: { first: ["grandmother", "imp"], other: ["grandmother", "imp"] },
});

function cannibalAfterEatingGrandmother() {
  const lineup = ["grandmother", "cannibal", "chambermaid", "fool", "tea-lady", "goon", "assassin", "imp"];
  const participants = lineup.map((_, index) => ({
    id: `cg${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = cannibalGrandmotherRules.createInitialState(participants, () => 0, { roleLineup: lineup });
  const state = secret(initial);
  state.players = lineup.map((role) => state.players.find(({ realRole }) => realRole === role)!);
  state.order = state.players.map(({ id }) => id);
  const grandmotherPlayer = state.players[0];
  state.phase = "day";
  state.dayStage = "nominations";
  state.firstNight = false;
  state.current = null;
  state.queue = [];
  state.executionBlock = grandmotherPlayer.id;
  state.executionBlockVotes = 1;
  state.executionBlockTied = false;
  state.executedToday = false;

  const game = cannibalGrandmotherRules.applyCommand(
    initial,
    participants[0],
    { type: "CLOSE_NOMINATIONS" },
    () => 0,
  ).state;
  const next = secret(game);
  return { game, next, participants };
}

function startInteractionGame() {
  const seats = interactionRoles.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const day = interactionRules.createInitialState(seats, random);
  const player = (role: string, game = day) => secret(game).players.find(({ realRole }) => realRole === role)!;
  secret(day).dayStage = "nominations";
  const night = interactionRules.applyCommand(day, seats[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  const choose = (game: AuthoritativeGameState, role: string, action: Record<string, string | boolean>) =>
    interactionRules.applyCommand(
      game,
      seats.find(({ id }) => id === player(role).id)!,
      { type: "NIGHT_CHOOSE", ...action },
      random,
    ).state;
  return { day, night, player, choose };
}

it("counts the Assassin passing but excludes the Demon notified by the Exorcist", () => {
  const { night, player, choose } = startInteractionGame();
  const demon = player("imp");
  const assassinPlayer = player("assassin");
  const blocked = choose(night, "exorcist", { targetPlayerId: demon.id });
  expect(secret(blocked).current?.kind).toBe("assassin");
  expect(player("imp", blocked).info.at(-1)).toContain("Exorcist");
  const afterPass = choose(blocked, "assassin", { pass: true });
  expect(player("assassin", afterPass).onceUsed).toBe(false);
  const dawn = choose(afterPass, "chambermaid", { targetPlayerId: demon.id, secondTargetPlayerId: assassinPlayer.id });
  expect(player("chambermaid", dawn).info.at(-1)).toBe("Chambermaid (Night 2): 1.");
});

it("lets the Assassin kill a Fool protected by the Tea Lady", () => {
  const { night, player, choose } = startInteractionGame();
  const target = player("fool");
  const s = secret(night);
  s.order = ["tea-lady", "fool", "assassin", "imp", "grandmother", "exorcist", "chambermaid"].map(
    (id) => player(id).id,
  );
  const blocked = choose(night, "exorcist", { targetPlayerId: player("imp").id });
  const after = choose(blocked, "assassin", { targetPlayerId: target.id });
  expect(player("fool", after)).toMatchObject({ alive: false, onceUsed: false });
  expect(player("assassin", after).onceUsed).toBe(true);
  expect(secret(after).nightDeaths).toContain(target.name);
});

it.each([false, true])("triggers the Grandmother only when sober (poisoned: %s)", (poisoned) => {
  const { day, night, player, choose } = startInteractionGame();
  const grandma = player("grandmother");
  const child = secret(day).players.find(({ id }) => id === grandma.grandchildId)!;
  expect(grandma.info.at(-1)).toContain(child.name);
  expect(child.info).toHaveLength(0);
  const ready = choose(night, "exorcist", { targetPlayerId: player("exorcist").id });
  const s = secret(ready);
  const target = s.players.find(({ id }) => id === child.id)!;
  target.onceUsed = true;
  s.players.find(({ realRole }) => realRole === "tea-lady")!.poisoned = true;
  player("grandmother", ready).poisoned = poisoned;
  const after = choose(ready, "imp", { targetPlayerId: child.id });
  expect(player("grandmother", after).alive).toBe(poisoned);
  expect(secret(after).nightDeaths).toEqual(poisoned ? [child.name] : [child.name, grandma.name]);
});

it("gives a Cannibal Grandmother a living grandchild and links the Demon kill", () => {
  const { game, next, participants } = cannibalAfterEatingGrandmother();
  const cannibalPlayer = next.players.find(({ realRole }) => realRole === "cannibal")!;
  const grandchild = next.players.find(({ id }) => id === cannibalPlayer.grandchildId)!;

  expect(cannibalPlayer.abilityRole).toBe("grandmother");
  expect(grandchild).toMatchObject({ realRole: "chambermaid", alive: true });
  const privateView = cannibalGrandmotherRules.projectPrivateState(game.secretState, cannibalPlayer.id);
  expect(privateView?.information.at(-1)).toContain("Your information:");
  expect(privateView?.information.at(-1)).not.toMatch(/grandmother|grandchild/i);

  const imp = next.players.find(({ realRole }) => realRole === "imp")!;
  const killed = cannibalGrandmotherRules.applyCommand(
    game,
    participants.find(({ id }) => id === imp.id)!,
    { type: "NIGHT_CHOOSE", targetPlayerId: grandchild.id },
    () => 0,
  ).state;
  expect(secret(killed).players.find(({ id }) => id === grandchild.id)?.alive).toBe(false);
  expect(secret(killed).players.find(({ id }) => id === cannibalPlayer.id)?.alive).toBe(false);
});

it("clears a Cannibal's Grandmother link at the next execution", () => {
  const p = {
    id: "cannibal",
    name: "Cannibal",
    realRole: "cannibal",
    abilityRole: "grandmother",
    grandchildId: "child",
    onceUsed: true,
    poisoned: false,
  };
  const context = {
    s: { cannibalRole: "grandmother" },
    p,
    target: { realRole: "goon", team: "Outsider" },
    cause: "execution",
    random: () => 0,
    services: {},
  } as unknown as Parameters<NonNullable<typeof cannibalHooks.afterDeath>>[0];

  cannibalHooks.afterDeath?.(context);
  expect(p).toMatchObject({ abilityRole: "goon", onceUsed: false, poisoned: false });
  expect(p).not.toHaveProperty("grandchildId");
});

const drunkennessRoles = [sailor, innkeeper, minstrel, fool, chambermaid, assassin, roles[4]];
const { ruleset: drunkennessRules } = createClocktowerScript({
  id: "drunkenness-test",
  name: "Drunkenness Test",
  version: "1.0.0",
  minPlayers: 7,
  maxPlayers: 7,
  roles: drunkennessRoles,
  counts: { 7: [5, 0, 1, 1] },
  nightOrder: { first: ["sailor"], other: ["sailor", "innkeeper", "imp"] },
});

function startDrunkennessGame() {
  const seats = drunkennessRoles.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = drunkennessRules.createInitialState(seats, random);
  const player = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const choose = (game: AuthoritativeGameState, role: string, target: string, second?: string) =>
    drunkennessRules.applyCommand(
      game,
      seats.find(({ id }) => id === player(game, role).id)!,
      {
        type: "NIGHT_CHOOSE",
        targetPlayerId: player(game, target).id,
        ...(second ? { secondTargetPlayerId: player(game, second).id } : {}),
      },
      random,
    ).state;
  const close = (game: AuthoritativeGameState, role?: string) => {
    const s = secret(game);
    s.dayStage = "nominations";
    s.executionBlock = role ? player(game, role).id : null;
    return drunkennessRules.applyCommand(game, seats[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  return { initial, player, choose, close };
}

it("lets the sober Sailor survive execution and expires their target's drunkenness at dusk", () => {
  const { initial, player, choose, close } = startDrunkennessGame();
  const day = choose(initial, "sailor", "fool");
  expect(player(day, "fool").drunkThroughDay).toBe(1);
  const night = close(day, "sailor");
  expect(player(night, "sailor").alive).toBe(true);
  expect(player(night, "fool").drunkThroughDay).toBeUndefined();
  const selfDrunkDay = choose(initial, "sailor", "sailor");
  expect(player(close(selfDrunkDay, "sailor"), "sailor").alive).toBe(false);
});

it("uses Innkeeper protection only during the night, with drunkenness continuing through the day", () => {
  const { initial, player, choose, close } = startDrunkennessGame();
  const day = choose(initial, "sailor", "fool");
  const nextNight = choose(close(day), "sailor", "sailor");
  const protectedNight = choose(nextNight, "innkeeper", "fool", "assassin");
  expect(player(protectedNight, "fool").drunkThroughDay).toBe(2);
  const nextDay = choose(protectedNight, "imp", "fool");
  expect(player(nextDay, "fool")).toMatchObject({ alive: true, onceUsed: false });
  expect(player(close(nextDay, "fool"), "fool").alive).toBe(false);
});

it("lets an Innkeeper who made themself drunk lose protection on both targets", () => {
  const { initial, player, choose, close } = startDrunkennessGame();
  const day = choose(initial, "sailor", "fool");
  const nextNight = choose(close(day), "sailor", "sailor");
  const unprotected = choose(nextNight, "innkeeper", "innkeeper", "assassin");
  expect(player(unprotected, "innkeeper").drunkThroughDay).toBe(2);
  expect(player(choose(unprotected, "imp", "assassin"), "assassin").alive).toBe(false);
});

it("applies Minstrel drunkenness after a Minion dies, through the next day", () => {
  const { initial, player, choose, close } = startDrunkennessGame();
  const day = choose(initial, "sailor", "fool");
  const night = close(day, "assassin");
  expect(player(night, "minstrel").drunkThroughDay).toBeUndefined();
  expect(player(night, "imp").drunkThroughDay).toBe(2);
  const afterSailor = choose(night, "sailor", "minstrel");
  const afterInnkeeper = choose(afterSailor, "innkeeper", "fool", "minstrel");
  const dawn = choose(afterInnkeeper, "imp", "minstrel");
  expect(player(dawn, "minstrel").alive).toBe(true);
  expect(player(dawn, "imp").drunkThroughDay).toBe(2);
  expect(player(close(dawn), "imp").drunkThroughDay).toBeUndefined();
});

const revivalRoles = [courtier, gambler, professor, grandmother, chambermaid, assassin, shabaloth];
const { ruleset: revivalRules } = createClocktowerScript({
  id: "revival-test",
  name: "Revival Test",
  version: "1.0.0",
  minPlayers: 7,
  maxPlayers: 7,
  roles: revivalRoles,
  counts: { 7: [5, 0, 1, 1] },
  nightOrder: {
    first: ["courtier", "grandmother"],
    other: ["courtier", "professor", "gambler", "shabaloth", "chambermaid"],
  },
});

function revivalGame() {
  const participants = revivalRoles.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = revivalRules.createInitialState(participants, random);
  const rolePlayer = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const act = (game: AuthoritativeGameState, role: string, choice: Record<string, string | boolean>, rng = random) =>
    revivalRules.applyCommand(
      game,
      participants.find(({ id }) => id === rolePlayer(game, role).id)!,
      { type: "NIGHT_CHOOSE", ...choice },
      rng,
    ).state;
  const nextNight = (day: AuthoritativeGameState, executedRole?: string) => {
    secret(day).dayStage = "nominations";
    secret(day).executionBlock = executedRole ? rolePlayer(day, executedRole).id : null;
    return revivalRules.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  return { initial, rolePlayer, act, nextNight };
}

it("allows the Courtier to choose an in-script character and sets a three-day duration", () => {
  const { initial, rolePlayer, act, nextNight } = revivalGame();
  expect(() => act(initial, "courtier", { characterId: "out-of-script" })).toThrow(
    "Choose a character on this script.",
  );
  const day = act(initial, "courtier", { characterId: "shabaloth" });
  expect(rolePlayer(day, "courtier").onceUsed).toBe(true);
  expect(rolePlayer(nextNight(day), "shabaloth").drunkThroughDay).toBe(3);
});

it("revives a Townsfolk, refreshes their first-night ability, and announces the revival at dawn", () => {
  const { initial, rolePlayer, act, nextNight } = revivalGame();
  const day = act(initial, "courtier", { characterId: "shabaloth" });
  const grandmotherPlayer = rolePlayer(day, "grandmother");
  grandmotherPlayer.onceUsed = true;
  grandmotherPlayer.ghostVote = false;
  const night = nextNight(day, "grandmother");
  const afterRevival = act(night, "professor", { targetPlayerId: grandmotherPlayer.id });
  expect(rolePlayer(afterRevival, "grandmother")).toMatchObject({ alive: true, onceUsed: false, ghostVote: true });
  expect(rolePlayer(afterRevival, "grandmother").info.length).toBe(grandmotherPlayer.info.length + 1);
  const publicView = revivalRules.projectPublicState(afterRevival.secretState) as {
    players: { id: string; alive: boolean }[];
  };
  expect(publicView.players.find(({ id }) => id === grandmotherPlayer.id)?.alive).toBe(false);
  const afterGuess = act(afterRevival, "gambler", { targetPlayerId: grandmotherPlayer.id, characterId: "grandmother" });
  const afterAttack = act(afterGuess, "shabaloth", {
    targetPlayerId: grandmotherPlayer.id,
    secondTargetPlayerId: rolePlayer(afterGuess, "gambler").id,
  });
  const dawn = act(afterAttack, "chambermaid", {
    targetPlayerId: grandmotherPlayer.id,
    secondTargetPlayerId: rolePlayer(afterAttack, "gambler").id,
  });
  expect(secret(dawn).notices).toContain(`${grandmotherPlayer.name} returned to life overnight.`);
});

it("kills the Gambler for a wrong guess and lets the Shabaloth revive a previously attacked dead player", () => {
  const { initial, rolePlayer, act, nextNight } = revivalGame();
  const day = act(initial, "courtier", { pass: true });
  const dead = rolePlayer(day, "assassin");
  dead.alive = false;
  secret(day).nightPicks[rolePlayer(day, "shabaloth").id] = [dead.id];
  const afterCourtier = act(nextNight(day), "courtier", { pass: true });
  const afterProfessor = act(afterCourtier, "professor", { pass: true });
  const afterGuess = act(afterProfessor, "gambler", { targetPlayerId: dead.id, characterId: "chambermaid" }, () => 0.1);
  expect(rolePlayer(afterGuess, "gambler").alive).toBe(false);
  expect(rolePlayer(afterGuess, "assassin").alive).toBe(true);
  expect(secret(afterGuess).nightDeaths).toContain(rolePlayer(afterGuess, "gambler").name);
});

it("preserves Po's charge through Exorcist suppression and resolves three distinct attacks in order", () => {
  const roster = [po, exorcist, courtier, professor, gambler, chambermaid, assassin];
  const { ruleset } = createClocktowerScript({
    id: "po-test",
    name: "Po Test",
    version: "1.0.0",
    minPlayers: 7,
    maxPlayers: 7,
    roles: roster,
    counts: { 7: [5, 0, 1, 1] },
    nightOrder: { first: [], other: ["exorcist", "po"] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = ruleset.createInitialState(participants, random);
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const nextNight = (game: AuthoritativeGameState) => {
    secret(game).dayStage = "nominations";
    return ruleset.applyCommand(game, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  const choose = (game: AuthoritativeGameState, actor: string, target?: string) =>
    ruleset.applyCommand(
      game,
      participants.find(({ id }) => id === get(game, actor).id)!,
      target ? { type: "NIGHT_CHOOSE", targetPlayerId: get(game, target).id } : { type: "NIGHT_CHOOSE", pass: true },
      random,
    ).state;
  const firstAttackNight = choose(nextNight(initial), "exorcist", "exorcist");
  get(firstAttackNight, "po").poisoned = true;
  const afterCharge = choose(firstAttackNight, "po");
  const skipped = choose(nextNight(afterCharge), "exorcist", "po");
  expect(skipped.phase).toBe("day");
  expect(get(skipped, "po").poCharged).toBe(true);
  const charged = choose(nextNight(skipped), "exorcist", "exorcist");
  expect(() => choose(charged, "po")).toThrow("This night action cannot be skipped.");
  const first = choose(charged, "po", "courtier");
  expect(() => choose(first, "po", "courtier")).toThrow("That player is not eligible for this action.");
  const second = choose(first, "po", "professor");
  expect(secret(second).nightDeaths).toHaveLength(0);
  const dawn = choose(second, "po", "gambler");
  expect(secret(dawn).nightDeaths).toEqual(["courtier", "professor", "gambler"].map((role) => get(dawn, role).name));
  expect(get(dawn, "po").poCharged).toBe(false);
});

function discretionaryGame() {
  const roster = [pacifist, tinker, teaLady, fool, assassin, roles[4]];
  const { ruleset } = createClocktowerScript({
    id: "discretionary-test",
    name: "Discretionary Test",
    version: "1.0.0",
    minPlayers: 6,
    maxPlayers: 6,
    roles: roster,
    counts: { 6: [3, 1, 1, 1] },
    nightOrder: { first: [], other: ["tinker", "imp"] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const day = ruleset.createInitialState(participants, random);
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const close = (decisions: StorytellerDecisionOverrides, execute?: string) => {
    secret(day).dayStage = "nominations";
    secret(day).executionBlock = execute ? get(day, execute).id : null;
    return ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random, decisions).state;
  };
  return { day, get, close };
}

it("allows a Pacifist to save good executions only while their ability works", () => {
  const { day, get, close } = discretionaryGame();
  secret(day).order = ["tea-lady", "imp", "tinker", "pacifist", "fool", "assassin"].map((role) => get(day, role).id);
  const decisions = { pacifistSavesExecution: true, tinkerDies: "never" } as const;
  expect(get(close(decisions, "tinker"), "tinker").alive).toBe(true);
  expect(get(close(decisions, "assassin"), "assassin").alive).toBe(false);
  get(day, "pacifist").poisoned = true;
  expect(get(close(decisions, "tinker"), "tinker").alive).toBe(false);
});

it("allows Tinker deaths by day or night and respects Tea Lady protection", () => {
  const { day, get, close } = discretionaryGame();
  secret(day).order = ["tea-lady", "tinker", "imp", "pacifist", "assassin", "fool"].map((role) => get(day, role).id);
  expect(get(close({ tinkerDies: "night" }), "tinker").alive).toBe(true);
  secret(day).order = ["tea-lady", "imp", "tinker", "pacifist", "assassin", "fool"].map((role) => get(day, role).id);
  const night = close({ tinkerDies: "night" });
  expect(secret(night).nightDeaths).toEqual([get(day, "tinker").name]);
  expect(secret(night).wokeTonight).not.toContain(get(day, "tinker").id);
  const daytimeDeath = close({ tinkerDies: "day" });
  expect(secret(daytimeDeath).notices).toContain(`${get(day, "tinker").name} died during the day.`);
  expect(secret(daytimeDeath).nightDeaths).toHaveLength(0);
});

it.each([
  ["fool", "Evil"],
  ["mastermind", "Good"],
  [null, "Good"],
])("continues with two living players and resolves Mastermind's final day (%s)", (target, winner) => {
  const roster = [fool, chambermaid, sailor, mastermind, po];
  const { ruleset } = createClocktowerScript({
    id: "mastermind-test",
    name: "Mastermind Test",
    version: "1.0.0",
    minPlayers: 5,
    maxPlayers: 5,
    roles: roster,
    counts: { 5: [3, 0, 1, 1] },
    nightOrder: { first: [], other: [] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = ruleset.createInitialState(participants, random);
  const s = secret(initial);
  s.players
    .filter(({ realRole }) => realRole === "chambermaid" || realRole === "sailor")
    .forEach((player) => {
      player.alive = false;
    });
  const close = (game: AuthoritativeGameState, execute: string | null) => {
    const secretState = secret(game);
    secretState.dayStage = "nominations";
    secretState.executionBlock = secretState.players.find(({ realRole }) => realRole === execute)?.id ?? null;
    return ruleset.applyCommand(game, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  const finalDay = close(initial, "po");
  expect(finalDay.phase).toBe("day");
  expect(secret(finalDay).winner).toBeNull();
  const result = close(finalDay, target);
  expect(secret(result).winner).toBe(winner);
  if (target === "fool") expect(secret(result).players.find(({ realRole }) => realRole === "fool")?.alive).toBe(true);
});

it("validates both Godfather setup modifiers and wakes for an Outsider who actually dies", () => {
  const butler = troubleBrewingRoles.find(({ id }) => id === "butler")!;
  const roster = [fool, chambermaid, sailor, gambler, tinker, butler, godfather, po];
  const script = createClocktowerScript({
    id: "godfather-test",
    name: "Godfather Test",
    version: "1.0.0",
    minPlayers: 6,
    maxPlayers: 6,
    roles: roster,
    counts: { 6: [3, 1, 1, 1] },
    nightOrder: { first: ["godfather"], other: ["godfather"] },
  });
  const more = ["fool", "chambermaid", "tinker", "butler", "godfather", "po"];
  const less = ["fool", "chambermaid", "sailor", "gambler", "godfather", "po"];
  expect(script.isValidLineup(6, more)).toBe(true);
  expect(script.isValidLineup(6, less)).toBe(true);
  expect(script.isValidLineup(6, ["fool", "chambermaid", "sailor", "tinker", "godfather", "po"])).toBe(false);
  const participants = more.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const day = script.ruleset.createInitialState(participants, random, { roleLineup: more });
  const s = secret(day);
  const get = (role: string) => s.players.find(({ realRole }) => realRole === role)!;
  expect(get("godfather").info.at(-1)).toMatch(/Outsiders in play: (Butler, Tinker|Tinker, Butler)\./);
  s.dayStage = "nominations";
  s.executionBlock = get("fool").id;
  const noKill = script.ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(noKill.phase).toBe("day");
  s.executionBlock = get("tinker").id;
  const revenge = script.ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(secret(revenge).current?.kind).toBe("godfather");
});

it.each([true, false])("resolves Shabaloth targets in order when the Goon is selected first: %s", (goonFirst) => {
  const roster = [gambler, courtier, professor, chambermaid, sailor, goon, assassin, shabaloth];
  const { ruleset } = createClocktowerScript({
    id: "goon-test",
    name: "Goon Test",
    version: "1.0.0",
    minPlayers: 8,
    maxPlayers: 8,
    roles: roster,
    counts: { 8: [5, 1, 1, 1] },
    nightOrder: { first: [], other: ["shabaloth", "assassin"] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const day = ruleset.createInitialState(participants, random);
  secret(day).dayStage = "nominations";
  const night = ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const choose = (game: AuthoritativeGameState, actor: string, first: string, second?: string) =>
    ruleset.applyCommand(
      game,
      participants.find(({ id }) => id === get(game, actor).id)!,
      {
        type: "NIGHT_CHOOSE",
        targetPlayerId: get(game, first).id,
        ...(second ? { secondTargetPlayerId: get(game, second).id } : {}),
      },
      random,
    ).state;
  const after = choose(night, "shabaloth", goonFirst ? "goon" : "gambler", goonFirst ? "gambler" : "goon");
  expect(get(after, "goon")).toMatchObject({ alive: true, alignment: "Evil", team: "Outsider" });
  expect(get(after, "shabaloth").drunkThroughDay).toBe(2);
  expect(get(after, "gambler").alive).toBe(goonFirst);
  const dawn = choose(after, "assassin", "goon");
  expect(get(dawn, "goon").alive).toBe(false);
  expect(get(dawn, "assassin").drunkThroughDay).toBeUndefined();
});

function delayedDemonGame(demon: RoleDefinition) {
  const roster = [demon, fool, exorcist, chambermaid, assassin];
  const { ruleset } = createClocktowerScript({
    id: "delayed-demon-test",
    name: "Delayed Demon Test",
    version: "1.0.0",
    minPlayers: 5,
    maxPlayers: 5,
    roles: roster,
    counts: { 5: [3, 0, 1, 1] },
    nightOrder: {
      first: demon.id === "pukka" ? ["pukka"] : [],
      other: demon.id === "pukka" ? ["exorcist", "pukka"] : ["zombuul"],
    },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = ruleset.createInitialState(participants, random);
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const close = (day: AuthoritativeGameState, role?: string) => {
    secret(day).dayStage = "nominations";
    secret(day).executionBlock = role ? get(day, role).id : null;
    return ruleset.applyCommand(day, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  };
  const choose = (game: AuthoritativeGameState, actor: string, target: string) =>
    ruleset.applyCommand(
      game,
      participants.find(({ id }) => id === get(game, actor).id)!,
      { type: "NIGHT_CHOOSE", targetPlayerId: get(game, target).id },
      random,
    ).state;
  return { ruleset, participants, initial, get, close, choose };
}

it("resolves the Pukka's previous attack under Exorcist suppression while the victim is still poisoned", () => {
  const { initial, get, close, choose } = delayedDemonGame(pukka);
  const day = choose(initial, "pukka", "fool");
  expect(get(day, "fool")).toMatchObject({ alive: true, pukkaPoisoned: true });
  const dawn = choose(close(day), "exorcist", "pukka");
  expect(get(dawn, "fool")).toMatchObject({ alive: false, onceUsed: false });
  expect(get(dawn, "fool").pukkaPoisoned).toBeUndefined();
  expect(get(dawn, "pukka").pukkaVictimId).toBeUndefined();
  expect(secret(dawn).wokeTonight).not.toContain(get(dawn, "pukka").id);
});

it("clears the Pukka's poison immediately when it dies", () => {
  const pukkaPlayer = { id: "pukka", realRole: "pukka", alive: false, poisoned: false };
  const victim = { id: "victim", realRole: "fool", alive: true, poisoned: false, pukkaPoisoned: true };
  pukkaHooks.onDeath?.({
    s: { players: [pukkaPlayer, victim] },
    p: pukkaPlayer,
  } as unknown as Parameters<NonNullable<typeof pukkaHooks.onDeath>>[0]);
  expect(victim.pukkaPoisoned).toBeUndefined();
});

it("keeps the Pukka's pending victim when drunk and resumes poisoning when sober", () => {
  const { initial, get, close, choose } = delayedDemonGame(pukka);
  const day = choose(initial, "pukka", "fool");
  get(day, "pukka").drunkThroughDay = 2;
  const night = choose(close(day), "exorcist", "exorcist");
  expect(get(night, "fool").pukkaPoisoned).toBeUndefined();
  const impairedDawn = choose(night, "pukka", "assassin");
  expect(get(impairedDawn, "pukka").pukkaVictimId).toBe(get(impairedDawn, "fool").id);
  expect(get(impairedDawn, "assassin").pukkaPoisoned).toBeUndefined();
  const sober = choose(close(impairedDawn), "exorcist", "assassin");
  expect(get(sober, "fool").pukkaPoisoned).toBe(true);
  const dawn = choose(sober, "pukka", "assassin");
  expect(get(dawn, "fool").alive).toBe(false);
  expect(get(dawn, "assassin").pukkaPoisoned).toBe(true);
});

it("treats the feigning Zombuul as dead publicly while preserving its second life and night ability", () => {
  const { ruleset, initial, get, close } = delayedDemonGame(zombuul);
  const firstDeath = close(initial, "zombuul");
  const demon = get(firstDeath, "zombuul");
  expect(demon).toMatchObject({ alive: true, registersDead: true });
  expect(firstDeath.phase).toBe("day");
  const publicView = ruleset.projectPublicState(firstDeath.secretState) as {
    players: { id: string; alive: boolean }[];
  };
  expect(publicView.players.find(({ id }) => id === demon.id)?.alive).toBe(false);
  expect(
    ruleset
      .projectPrivateState(firstDeath.secretState, demon.id)
      ?.actions.some(({ command }) => command.type === "NOMINATE"),
  ).toBe(false);
  const day = close(firstDeath);
  expect(secret(day).current?.kind).toBe("zombuul");
});

it("permits executing a visibly dead Zombuul again and ends the game only on the real death", () => {
  const { initial, get, close } = delayedDemonGame(zombuul);
  const firstDeath = close(initial, "zombuul");
  expect(secret(firstDeath).winner).toBeNull();
  const secondDeath = close(firstDeath, "zombuul");
  expect(get(secondDeath, "zombuul").alive).toBe(false);
  expect(secret(secondDeath).winner).toBe("Good");
});

it("offers the full BMR roster and generates legal lineups across supported player counts", () => {
  expect(new Set(badMoonRisingRoles.map(({ id }) => id)).size).toBe(25);
  expect(badMoonRisingRoles.filter(({ team }) => team === "Townsfolk")).toHaveLength(13);
  for (let count = badMoonRising.minPlayers; count <= badMoonRising.maxPlayers; count++) {
    const lineups = generateBadMoonRisingLineupCandidates(count, random, 1);
    expect(lineups).toHaveLength(1);
    const participants = Array.from({ length: count }, (_, index) => ({
      id: `p${index}`,
      displayName: `Player ${index}`,
      isHost: index === 0,
    }));
    const state = badMoonRising.createInitialState(participants, random, { roleLineup: lineups[0] });
    expect(secret(state).players).toHaveLength(count);
  }
});

it("shows the Lunatic their believed Demon and shares their fake attack only with the real Demon", () => {
  const lineup = ["chambermaid", "courtier", "fool", "gambler", "sailor", "lunatic", "assassin", "pukka"];
  const participants = lineup.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = badMoonRising.createInitialState(participants, random, { roleLineup: lineup });
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const fake = get(initial, "lunatic");
  const victim = get(initial, "fool");
  const demon = get(initial, "pukka");
  const view = badMoonRising.projectPrivateState(initial.secretState, fake.id);
  expect(view?.role).toMatchObject({ id: "pukka", team: "Demon" });
  expect(view?.prompt).toBe("Night action: pukka.");
  expect(demon.info).toContain(`${fake.name} is the Lunatic.`);
  const result = badMoonRising.applyCommand(
    initial,
    participants.find(({ id }) => id === fake.id)!,
    { type: "NIGHT_CHOOSE", targetPlayerId: victim.id },
    random,
  ).state;
  expect(get(result, "pukka").info).toContain(`The Lunatic chose ${victim.name}.`);
  expect(get(result, "fool").pukkaPoisoned).toBeUndefined();
  expect(get(result, "lunatic").team).toBe("Outsider");
  expect(get(result, "fool").info).not.toContain(`The Lunatic chose ${victim.name}.`);
});

it.each(["drunk", "poisoned"] as const)("does not share Lunatic picks while %s", (state) => {
  const lineup = ["chambermaid", "courtier", "fool", "gambler", "sailor", "lunatic", "assassin", "pukka"];
  const participants = lineup.map((_, index) => ({
    id: `lp${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const game = badMoonRising.createInitialState(participants, random, { roleLineup: lineup });
  const fake = secret(game).players.find(({ realRole }) => realRole === "lunatic")!;
  const demon = secret(game).players.find(({ realRole }) => realRole === "pukka")!;
  const victim = secret(game).players.find(({ realRole }) => realRole === "fool")!;
  if (state === "drunk") fake.drunkThroughDay = 1;
  else fake.poisoned = true;
  const result = badMoonRising.applyCommand(
    game,
    participants.find(({ id }) => id === fake.id)!,
    { type: "NIGHT_CHOOSE", targetPlayerId: victim.id },
    random,
  ).state;
  expect(secret(result).players.find(({ id }) => id === demon.id)?.info).not.toContain(
    `The Lunatic chose ${victim.name}.`,
  );
  expect(secret(result).players.find(({ id }) => id === victim.id)?.pukkaPoisoned).toBeUndefined();
});

it("counts a Lunatic's first-night fake-info wake for the Chambermaid", () => {
  const lineup = ["chambermaid", "courtier", "fool", "gambler", "sailor", "lunatic", "assassin", "po"];
  const participants = lineup.map((_, index) => ({
    id: `lw${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const game = badMoonRising.createInitialState(participants, random, { roleLineup: lineup });
  const fake = secret(game).players.find(({ realRole }) => realRole === "lunatic")!;
  expect(fake.role).toBe("po");
  expect(secret(game).wokeTonight).toContain(fake.id);
});

it("waits for an executed Moonchild to choose publicly and resolves their choice that night", () => {
  const roster = [fool, chambermaid, gambler, moonchild, assassin, po];
  const { ruleset } = createClocktowerScript({
    id: "moonchild-test",
    name: "Moonchild Test",
    version: "1.0.0",
    minPlayers: 6,
    maxPlayers: 6,
    roles: roster,
    counts: { 6: [3, 1, 1, 1] },
    nightOrder: { first: [], other: ["moonchild"] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = ruleset.createInitialState(participants, random);
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const child = get(initial, "moonchild");
  const target = get(initial, "gambler");
  secret(initial).dayStage = "nominations";
  secret(initial).executionBlock = child.id;
  const paused = ruleset.applyCommand(initial, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(paused.phase).toBe("day");
  expect(get(paused, "moonchild").alive).toBe(false);
  const choice = ruleset
    .projectPrivateState(paused.secretState, child.id)
    ?.actions.find(({ command }) => command.type === "DAY_ROLE_CHOOSE" && command.targetPlayerId === target.id);
  expect(choice).toBeDefined();
  const dawn = ruleset.applyCommand(
    paused,
    participants.find(({ id }) => id === child.id)!,
    choice!.command,
    random,
  ).state;
  expect(get(dawn, "gambler").alive).toBe(false);
  expect(secret(dawn).notices).toContain(`${child.name} chose ${target.name} as the Moonchild.`);
  expect(secret(dawn).wokeTonight).not.toContain(child.id);
});

it.each([true, false])("resolves a Gossip statement only if true (truth: %s)", (truth) => {
  const roster = [gossip, chambermaid, gambler, assassin, po];
  const { ruleset } = createClocktowerScript({
    id: "gossip-test",
    name: "Gossip Test",
    version: "1.0.0",
    minPlayers: 5,
    maxPlayers: 5,
    roles: roster,
    counts: { 5: [3, 0, 1, 1] },
    nightOrder: { first: [], other: ["gossip"] },
  });
  const participants = roster.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = ruleset.createInitialState(participants, random);
  const get = (game: AuthoritativeGameState, role: string) =>
    secret(game).players.find(({ realRole }) => realRole === role)!;
  const gossipPlayer = get(initial, "gossip");
  const victim = get(initial, "gambler");
  const command = {
    type: "DAY_ROLE_CLAIM",
    roleId: "gossip",
    statementText: truth ? `${victim.name} is the Gambler.` : `${victim.name} is the Chambermaid.`,
  };
  const actor = participants.find(({ id }) => id === gossipPlayer.id)!;
  const claim = ruleset.applyCommand(initial, actor, command, random, {
    gossipStatementTruth: truth,
  }).state;
  expect(secret(claim).notices.at(-1)).toContain(`gossiped: “${command.statementText}”`);
  expect(() => ruleset.applyCommand(claim, actor, command, random)).toThrow("This public claim is unavailable.");
  secret(claim).dayStage = "nominations";
  const dawn = ruleset.applyCommand(claim, participants[0], { type: "CLOSE_NOMINATIONS" }, random, {
    gossipVictimId: victim.id,
  }).state;
  expect(get(dawn, "gambler").alive).toBe(!truth);
  expect(secret(dawn).wokeTonight).not.toContain(gossipPlayer.id);
});

it("chooses an unprotected player for a true Gossip statement", () => {
  const protectedPlayer = { id: "protected", alive: true };
  const eligiblePlayer = { id: "eligible", alive: true };
  const gossipPlayer = { gossipWasTrue: true };
  const state = { players: [protectedPlayer, eligiblePlayer] };
  const context = {
    s: state,
    p: gossipPlayer,
    random,
    storytellerDecisions: { gossipVictimId: protectedPlayer.id },
    services: {
      abilityWorks: () => true,
      alive: ({ players }: typeof state) => players,
      isProtectedFromDeath: (_state: typeof state, target: typeof protectedPlayer) => target.id === protectedPlayer.id,
      pick: <T>(values: readonly T[]) => values[0],
      kill: (_state: typeof state, target: typeof protectedPlayer) => {
        target.alive = false;
      },
    },
  } as unknown as Parameters<NonNullable<typeof gossipHooks.beforeNightChoice>>[0];
  gossipHooks.beforeNightChoice?.(context);
  expect(protectedPlayer.alive).toBe(true);
  expect(eligiblePlayer.alive).toBe(false);
});

it.each(["po", "pukka", "shabaloth", "zombuul"])("advances two nights using the full BMR ruleset with %s", (demon) => {
  const lineup = ["sailor", "courtier", "chambermaid", "innkeeper", "gambler", "assassin", demon];
  const participants = lineup.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  let game = badMoonRising.createInitialState(participants, random, { roleLineup: lineup });
  function finishPendingNight() {
    for (let step = 0; game.phase === "night" && step < 25; step++) {
      const current = secret(game).current!;
      const actor = participants.find(({ id }) => id === current.playerId)!;
      const actions = badMoonRising.projectPrivateState(game.secretState, actor.id)!.actions;
      const action = actions.find(({ command }) => command.pass === true) ?? actions[0];
      expect(action).toBeDefined();
      game = badMoonRising.applyCommand(game, actor, action.command, random).state;
    }
    expect(game.phase).toBe("day");
  }
  finishPendingNight();
  expect(game.dayNumber).toBe(1);
  secret(game).dayStage = "nominations";
  game = badMoonRising.applyCommand(game, participants[0], { type: "CLOSE_NOMINATIONS" }, random).state;
  expect(game.publicState).toMatchObject({ headline: "Night 2 falls" });
  finishPendingNight();
  expect(game.dayNumber).toBe(2);
});

it("advances the first BMR night with a human Po and six bots", () => {
  const lineup = ["sailor", "courtier", "chambermaid", "innkeeper", "gambler", "assassin", "po"];
  const participants = lineup.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: false,
    isBot: true,
  }));
  let game = badMoonRising.createInitialState(participants, random, { roleLineup: lineup });
  const poPlayer = secret(game).players.find(({ realRole }) => realRole === "po")!;
  poPlayer.isBot = false;
  poPlayer.isHost = true;

  for (let step = 0; game.phase === "night" && step < 10; step++) {
    expect(hasBotAction(badMoonRising, game)).toBe(true);
    const scheduled = scheduleBotAction(badMoonRising, game, 1000);
    expect(botActionDueAt(scheduled)).toBe(1000);
    const turn = runNextBotAction(badMoonRising, scheduled, random);
    expect(turn?.action.actorId).not.toBe(poPlayer.id);
    expect(turn).not.toBeNull();
    game = turn!.state;
  }
  expect(game.phase).toBe("day");
  expect(game.dayNumber).toBe(1);
});
