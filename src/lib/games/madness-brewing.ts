import type {
  AuthoritativeGameState,
  GameCommand,
  GameInitializationOptions,
  GameRuleset,
  GameTransition,
  JsonValue,
  PlayerPrivateView,
  PublicGameView,
  StorytellerDecisionOverrides,
} from "@/domain/game/types";
import { GameCommandError } from "@/domain/game/types";
import {
  sharedAbilityWorks,
  sharedApplyPoisonerPick,
  sharedClearPoisonerPick,
  sharedEmpathCount,
  sharedEvilRegistrationChoices,
  sharedFortuneTellerResult,
  sharedMayorWinsAtThree,
  sharedOutsiderSetupModifier,
  sharedProtectedFromDemon,
  sharedPromoteToImp,
  sharedRavenkeeperRevealRole,
  sharedRegistersAs,
  sharedRegistersAsEvil,
  sharedSaintWinsEvilOnExecution,
  sharedSlayerTargetIsDemon,
  sharedStartingInformation,
} from "@/lib/games/shared-role-mechanics";
import { sharedRoleDefinition } from "@/lib/games/shared-role-definitions";
import type { SharedRoleDefinition } from "@/lib/games/shared-role-definitions";

type Team = "Townsfolk" | "Outsider" | "Minion" | "Demon";
export type MadnessBrewingRole = SharedRoleDefinition;
const roles: MadnessBrewingRole[] = [
  {
    id: "noble",
    name: "Noble",
    team: "Townsfolk",
    ability: "You start knowing 3 players, 1 and only 1 of which is evil.",
    first: true,
  },
  sharedRoleDefinition("librarian", "madness-brewing"),
  sharedRoleDefinition("empath", "madness-brewing"),
  sharedRoleDefinition("fortune-teller", "madness-brewing"),
  {
    id: "oracle",
    name: "Oracle",
    team: "Townsfolk",
    ability: "Each night, you learn how many dead players are evil.",
    repeat: true,
  },
  sharedRoleDefinition("monk", "madness-brewing"),
  sharedRoleDefinition("slayer", "madness-brewing"),
  {
    id: "seamstress",
    name: "Seamstress",
    team: "Townsfolk",
    ability:
      "Once per game, at night, choose 2 players (not yourself): you learn if they are the same alignment.",
    once: true,
  },
  sharedRoleDefinition("soldier", "madness-brewing"),
  sharedRoleDefinition("ravenkeeper", "madness-brewing"),
  {
    id: "cannibal",
    name: "Cannibal",
    team: "Townsfolk",
    ability:
      "You have the ability of the recently killed executee. If they are evil, you are poisoned until a good player dies by execution.",
    repeat: true,
  },
  sharedRoleDefinition("mayor", "madness-brewing"),
  sharedRoleDefinition("drunk", "madness-brewing"),
  {
    id: "lunatic",
    name: "Lunatic",
    team: "Outsider",
    ability:
      "You think you are a Demon, but you are not. The Demon knows who you are & who you choose at night.",
  },
  sharedRoleDefinition("recluse", "madness-brewing"),
  sharedRoleDefinition("saint", "madness-brewing"),
  sharedRoleDefinition("baron", "madness-brewing"),
  {
    id: "marionette",
    name: "Marionette",
    team: "Minion",
    ability:
      "You think you are a good character, but you are not. The Demon knows who you are. [You neighbor the Demon]",
  },
  sharedRoleDefinition("poisoner", "madness-brewing"),
  sharedRoleDefinition("spy", "madness-brewing"),
  {
    id: "fang-gu",
    name: "Fang Gu",
    team: "Demon",
    ability:
      "Each night, choose a player: they die. The 1st Outsider this kills becomes an evil Fang Gu & you die instead. [+1 Outsider]",
    repeat: true,
  },
  sharedRoleDefinition("imp", "madness-brewing"),
  {
    id: "vigormortis",
    name: "Vigormortis",
    team: "Demon",
    ability:
      "Each night, choose a player: they die. Minions you kill keep their ability & poison 1 Townsfolk neighbor. [-1 Outsider]",
    repeat: true,
  },
];
const roleMap = Object.fromEntries(roles.map((r) => [r.id, r])) as Record<
  string,
  MadnessBrewingRole
>;
const byTeam = (team: Team) =>
  roles.filter((r) => r.team === team).map((r) => r.id);
const shuffle = <T>(values: T[], r: () => number) => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
export const madnessBrewingRoles = roles;
export const madnessBrewingSetupCounts: Record<
  number,
  [number, number, number, number]
> = {
  5: [3, 0, 1, 1],
  6: [3, 1, 1, 1],
  7: [5, 0, 1, 1],
  8: [5, 1, 1, 1],
  9: [5, 2, 1, 1],
  10: [7, 0, 2, 1],
  11: [7, 1, 2, 1],
  12: [7, 2, 2, 1],
  13: [9, 0, 3, 1],
  14: [9, 1, 3, 1],
  15: [9, 2, 3, 1],
};
const counts = madnessBrewingSetupCounts;

export function canonicalMadnessBrewingLineup(lineup: string[]) {
  return [...lineup].sort().join(",");
}

export function isValidMadnessBrewingLineup(
  playerCount: number,
  lineup: string[],
) {
  const setup = counts[playerCount];
  if (
    !setup ||
    lineup.length !== playerCount ||
    new Set(lineup).size !== lineup.length
  ) {
    return false;
  }
  if (lineup.some((id) => !roleMap[id])) return false;
  if (lineup.includes("baron") && lineup.includes("fang-gu")) return false;

  const [townsfolkCount, outsiderCount, minionCount, demonCount] = setup;
  const outsiderModifier = sharedOutsiderSetupModifier({
    minionRoleIds: lineup,
    demonRoleId: lineup.find((id) => roleMap[id].team === "Demon"),
    demonModifiers: { "fang-gu": 1, vigormortis: -1 },
  });
  const actualCounts = {
    Townsfolk: lineup.filter((id) => roleMap[id].team === "Townsfolk").length,
    Outsider: lineup.filter((id) => roleMap[id].team === "Outsider").length,
    Minion: lineup.filter((id) => roleMap[id].team === "Minion").length,
    Demon: lineup.filter((id) => roleMap[id].team === "Demon").length,
  };

  return (
    actualCounts.Townsfolk === townsfolkCount - outsiderModifier &&
    actualCounts.Outsider === outsiderCount + outsiderModifier &&
    actualCounts.Minion === minionCount &&
    actualCounts.Demon === demonCount &&
    actualCounts.Townsfolk >= 0 &&
    actualCounts.Outsider >= 0
  );
}

export function generateMadnessBrewingLineupCandidates(
  playerCount: number,
  random: () => number,
  desiredCount = 32,
  excludedLineups: string[][] = [],
) {
  const setup = counts[playerCount];
  if (!setup) throw new Error("Madness Brewing supports 5–15 players.");
  const excluded = new Set(excludedLineups.map(canonicalMadnessBrewingLineup));
  const candidates = new Map<string, string[]>();
  const add = (lineup: string[]) => {
    const key = canonicalMadnessBrewingLineup(lineup);
    if (
      isValidMadnessBrewingLineup(playerCount, lineup) &&
      !excluded.has(key)
    ) {
      candidates.set(key, lineup);
    }
  };

  const [baseTownsfolk, baseOutsiders, minionCount] = setup;
  const townsfolkRoles = byTeam("Townsfolk");
  const outsiderRoles = byTeam("Outsider");
  const minionRoles = byTeam("Minion");
  const demonRoles = shuffle(byTeam("Demon"), random);
  let attempts = 0;
  while (candidates.size < desiredCount && attempts < desiredCount * 100) {
    attempts++;
    const minions = shuffle(minionRoles, random).slice(0, minionCount);
    const includedDemons = new Set(
      [...candidates.values()].map((lineup) =>
        lineup.find((id) => roleMap[id].team === "Demon"),
      ),
    );
    const missingDemons = demonRoles.filter((id) => !includedDemons.has(id));
    const demonId = missingDemons.length
      ? missingDemons[0]
      : shuffle(demonRoles, random)[0];
    const demons = [demonId];
    const modifier = sharedOutsiderSetupModifier({
      minionRoleIds: minions,
      demonRoleId: demons[0],
      demonModifiers: { "fang-gu": 1, vigormortis: -1 },
    });
    const townCount = baseTownsfolk - modifier;
    const outsiderCount = baseOutsiders + modifier;
    if (
      townCount < 0 ||
      outsiderCount < 0 ||
      outsiderCount > outsiderRoles.length
    )
      continue;
    add([
      ...shuffle(townsfolkRoles, random).slice(0, townCount),
      ...shuffle(outsiderRoles, random).slice(0, outsiderCount),
      ...minions,
      ...demons,
    ]);
  }

  return [...candidates.values()];
}

export function extractRecentMadnessBrewingLineups(
  games: Array<{ publicState?: unknown; secretState?: unknown }>,
) {
  const roleIdByName = new Map(roles.map((role) => [role.name, role.id]));
  const lineups = games.flatMap((game) => {
    const secret = game.secretState as
      { players?: Array<{ realRole?: unknown }> } | undefined;
    const actualRoles = secret?.players?.map((player) => player.realRole);
    if (
      actualRoles?.length &&
      actualRoles.every(
        (id): id is string =>
          typeof id === "string" && Boolean(roleCountById(id)),
      )
    ) {
      return isValidMadnessBrewingLineup(actualRoles.length, actualRoles)
        ? [actualRoles]
        : [];
    }
    const publicState = game.publicState as
      { revealedRoles?: Array<{ roleName?: unknown }> } | undefined;
    const revealed = publicState?.revealedRoles?.map((player) =>
      typeof player.roleName === "string"
        ? roleIdByName.get(player.roleName)
        : undefined,
    );
    return revealed?.length &&
      revealed.every((id): id is string => Boolean(id)) &&
      isValidMadnessBrewingLineup(revealed.length, revealed)
      ? [revealed]
      : [];
  });
  return [
    ...new Map(
      lineups.map((lineup) => [canonicalMadnessBrewingLineup(lineup), lineup]),
    ).values(),
  ];
}

function roleCountById(id: string) {
  return Object.hasOwn(roleMap, id);
}

type P = {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  alive: boolean;
  role: string;
  realRole: string;
  team: Team;
  drunkAs?: string;
  poisoned: boolean;
  poisonedBy?: string;
  onceUsed: boolean;
  ghostVote: boolean;
  info: string[];
  redHerring: boolean;
};
type Task = { playerId: string; kind: string };
type S = {
  players: P[];
  order: string[];
  day: number;
  phase: "night" | "day" | "finished";
  dayStage: "discussion" | "nominations" | null;
  nominationStage: "accusation" | "defense" | "countdown" | "voting" | null;
  nominationEndsAt: number | null;
  discussionEndsAt: number | null;
  voteTurnEndsAt: number | null;
  firstNight: boolean;
  queue: Task[];
  current: Task | null;
  attackResolved: boolean;
  nightDeaths: string[];
  newDemonIds: string[];
  nightPicks: Record<string, string[]>;
  priorExecution: string | null;
  executedToday: boolean;
  nominations: string[];
  nominationResults: Array<{ nomineeId: string; votes: number }>;
  executionBlock: string | null;
  executionBlockVotes: number;
  executionBlockTied: boolean;
  nominatedBy: string[];
  botNominationsDecided: string[];
  botVotesDecided: string[];
  votes: Record<string, boolean>;
  voteChoices: Record<string, "yes" | "no" | "abstain">;
  voteOrder: string[];
  voteCursor: number;
  currentVoterId: string | null;
  currentNominee: string | null;
  nominationCursor: string | null;
  nominationUsed: boolean;
  virginSpent: boolean;
  notices: string[];
  winner: string | null;
  demonBluffs: string[];
  aiEnabled: boolean;
  fangGuJumped?: boolean;
  lunaticChoices?: Record<string, string>;
  vigormortisVictims?: string[];
  vigormortisPoisonTargets?: string[];
  cannibalRole?: string | null;
  cannibalPoisoned?: boolean;
  cannibalFirstInfoUsed?: boolean;
};
const makePublic = (s: S): PublicGameView => {
  const currentVoterId = nextVotePlayerId(s);
  return {
    headline: s.winner
      ? `${s.winner} wins`
      : s.phase === "night"
        ? s.day === 0
          ? "The first night begins"
          : `Night ${s.day} falls`
        : `Day ${s.day}: discuss, nominate, and vote`,
    aiEnabled: s.aiEnabled === true,
    dayStage: s.phase === "day" ? (s.dayStage ?? "nominations") : null,
    nominationStage:
      s.phase === "day"
        ? (s.nominationStage ?? (s.currentNominee ? "voting" : null))
        : null,
    nominationEndsAt:
      s.phase === "day" && s.currentNominee ? s.nominationEndsAt : null,
    voteStartsAt:
      s.phase === "day" &&
      (s.nominationStage ?? (s.currentNominee ? "voting" : null)) ===
        "countdown"
        ? s.nominationEndsAt
        : null,
    highlightedPlayerId:
      (s.nominationStage ?? (s.currentNominee ? "voting" : null)) ===
      "countdown"
        ? s.currentNominee
        : (s.nominationStage ?? (s.currentNominee ? "voting" : null)) ===
            "voting"
          ? currentVoterId
          : null,
    discussionEndsAt:
      s.phase === "day" && s.dayStage === "discussion"
        ? s.discussionEndsAt
        : null,
    voteTurnEndsAt:
      s.phase === "day" &&
      s.currentNominee &&
      (s.nominationStage ?? "voting") === "voting"
        ? (s.voteTurnEndsAt ?? 0)
        : null,
    players: bySeatingOrder(s).map((p) => ({
      id: p.id,
      displayName: p.name,
      alive: p.alive || (s.phase === "night" && s.nightDeaths.includes(p.name)),
      hasGhostVote: p.ghostVote,
    })),
    livingPlayerCount: alive(s).length,
    votesRequiredForBlock: Math.ceil(alive(s).length / 2),
    currentNomination: s.currentNominee
      ? {
          nomineeId: s.currentNominee,
          nomineeName:
            s.players.find((p) => p.id === s.currentNominee)?.name ?? "",
          nominatorName:
            s.players.find((p) => p.id === s.nominationCursor)?.name ?? "",
          votesFor: Object.values(s.votes).filter(Boolean).length,
          ballots: Object.entries(s.votes)
            .filter(([, vote]) => vote)
            .map(([playerId]) => ({
              playerId,
              displayName: s.players.find((p) => p.id === playerId)?.name ?? "",
              vote: true,
            })),
        }
      : null,
    currentVoter:
      (s.nominationStage ?? (s.currentNominee ? "voting" : null)) ===
        "voting" && currentVoterId
        ? {
            playerId: currentVoterId,
            displayName:
              s.players.find((p) => p.id === currentVoterId)?.name ?? "",
          }
        : null,
    executionBlock: s.executionBlock
      ? {
          nomineeId: s.executionBlock,
          nomineeName:
            s.players.find((p) => p.id === s.executionBlock)?.name ?? "",
          votes: s.executionBlockVotes,
        }
      : null,
    executionBlockTied: s.executionBlockTied,
    notices: s.notices.filter(
      (notice) =>
        !/\bvoted (yes|no) on\b/i.test(notice) &&
        !/^The accusation ends\. The nominee has one minute to defend\.$|^The defence ends\. Voting begins after the five-second countdown\.$|^The vote sweep begins with the nominee and proceeds clockwise\.$/.test(
          notice,
        ),
    ),
    ...(s.phase === "finished"
      ? {
          revealedRoles: s.players.map((p) => ({
            playerId: p.id,
            displayName: p.name,
            roleName: roleMap[p.realRole].name,
            team: p.team,
            alive: p.alive,
            ...(p.realRole === "drunk" && p.drunkAs
              ? { believedAs: roleMap[p.drunkAs].name }
              : {}),
          })),
        }
      : {}),
  };
};
const state = (s: S): AuthoritativeGameState => ({
  phase: s.phase,
  dayNumber: s.day,
  publicState: makePublic(s) as unknown as JsonValue,
  secretState: s as unknown as JsonValue,
});
function fail(code: string, msg: string): never {
  throw new GameCommandError(code, msg);
}
const pick = <T>(arr: T[], r: () => number) =>
  arr[Math.floor(r() * arr.length)];
const alive = (s: S) => s.players.filter((p) => p.alive);
const bySeatingOrder = (s: S) =>
  s.order
    .map((id) => s.players.find((p) => p.id === id))
    .filter((p): p is P => Boolean(p));
function voteOrder(s: S) {
  if (s.voteOrder?.length) return s.voteOrder;
  if (!s.currentNominee) return [];
  const nomineeSeat = s.order.indexOf(s.currentNominee);
  return s.order.slice(nomineeSeat).concat(s.order.slice(0, nomineeSeat));
}
function voteChoices(s: S) {
  return (
    s.voteChoices ??
    Object.fromEntries(
      Object.entries(s.votes ?? {}).map(([id, vote]) => [
        id,
        vote ? "yes" : "no",
      ]),
    )
  );
}
function nextVotePlayerId(s: S) {
  if (s.currentVoterId) return s.currentVoterId;
  return (
    voteOrder(s).find((id, index) => {
      const voter = s.players.find((player) => player.id === id);
      return Boolean(
        index >= (s.voteCursor ?? 0) &&
        voter &&
        !Object.hasOwn(voteChoices(s), id) &&
        (voter.alive || voter.ghostVote),
      );
    }) ?? null
  );
}
function advanceVoteCursor(s: S) {
  const order = voteOrder(s);
  s.voteCursor ??= 0;
  while (s.voteCursor < order.length) {
    const id = order[s.voteCursor];
    const voter = s.players.find((player) => player.id === id);
    if (!voter || (!voter.alive && !voter.ghostVote)) {
      s.voteCursor++;
      continue;
    }
    s.currentVoterId = id;
    return;
  }
  s.currentVoterId = null;
}
function settleVote(s: S, targetId: string) {
  const target = s.players.find((player) => player.id === targetId);
  if (!target) return;
  const yes = Object.values(s.votes).filter(Boolean).length;
  const threshold = Math.ceil(alive(s).length / 2);
  s.nominationResults.push({ nomineeId: target.id, votes: yes });
  const qualifying = s.nominationResults.filter(
    (result) => result.votes >= threshold,
  );
  const highest = qualifying.reduce(
    (max, result) => Math.max(max, result.votes),
    0,
  );
  const leaders = qualifying.filter((result) => result.votes === highest);
  s.executionBlockVotes = highest;
  s.executionBlockTied = leaders.length > 1;
  s.executionBlock = leaders.length === 1 ? leaders[0].nomineeId : null;
  if (!target.alive)
    s.notices.push(`${target.name} is already dead and cannot be executed.`);
  else if (yes < threshold)
    s.notices.push(
      `${target.name} received ${yes} votes; ${threshold} are needed to get on the block.`,
    );
  else if (s.executionBlockTied)
    s.notices.push(
      `The vote is tied at ${highest}. No one is currently on the block.`,
    );
  else {
    const nominee = s.players.find((player) => player.id === s.executionBlock)!;
    s.notices.push(`${nominee.name} is on the block with ${highest} votes.`);
  }
  s.currentNominee = null;
  s.nominationStage = null;
  s.nominationEndsAt = null;
  s.currentVoterId = null;
  s.votes = {};
  s.voteChoices = {};
  s.voteOrder = [];
  s.voteCursor = 0;
  s.voteTurnEndsAt = null;
  s.botVotesDecided = [];
}
const neighbors = (s: S, p: P): [P, P] => {
  const ix = s.order.indexOf(p.id);
  const find = (direction: 1 | -1) => {
    for (let d = 1; d < s.order.length; d++) {
      const q = s.players.find(
        (x) =>
          x.id ===
          s.order[(ix + direction * d + s.order.length) % s.order.length],
      );
      if (q?.alive) return q;
    }
    return p;
  };
  return [find(-1), find(1)];
};
function closestTownsfolkNeighbors(s: S, p: P) {
  const index = s.order.indexOf(p.id);
  const found = new Map<string, P>();
  for (const direction of [-1, 1] as const) {
    for (let distance = 1; distance < s.order.length; distance++) {
      const candidate = s.players.find(
        (player) =>
          player.id ===
          s.order[
            (index + direction * distance + s.order.length) % s.order.length
          ],
      );
      if (candidate?.team === "Townsfolk") {
        found.set(candidate.id, candidate);
        break;
      }
    }
  }
  return [...found.values()];
}
const apparentRole = (p: P) =>
  p.realRole === "drunk" ||
  p.realRole === "marionette" ||
  p.realRole === "lunatic"
    ? p.role
    : p.realRole;
const abilityWorks = (p: P) =>
  sharedAbilityWorks(p, ["drunk", "marionette", "lunatic"]);
function protectedFromDemonPlayer(s: S, target: P) {
  return sharedProtectedFromDemon(
    target,
    s.players,
    s.nightPicks,
    (player) =>
      player.realRole === "soldier" ||
      (player.realRole === "cannibal" && s.cannibalRole === "soldier"),
    (player) =>
      player.realRole === "monk" ||
      (player.realRole === "cannibal" && s.cannibalRole === "monk"),
  );
}
function registrationPlayer(s: S, player: P): P {
  return player.realRole === "cannibal" &&
    (s.cannibalRole === "recluse" || s.cannibalRole === "spy")
    ? { ...player, realRole: s.cannibalRole }
    : player;
}
function registersAs(s: S, player: P, team: Team, random: () => number) {
  return sharedRegistersAs(registrationPlayer(s, player), team, random);
}
function registersEvil(
  s: S,
  player: P,
  random: () => number,
  override?: boolean,
) {
  return sharedRegistersAsEvil(registrationPlayer(s, player), random, override);
}
function evilRegistrationChoices(
  s: S,
  focal: P,
  kind: "chef" | "empath",
  desiredCount: number,
) {
  const ring = s.order.map((id) =>
    s.players.find((player) => player.id === id)!,
  );
  return sharedEvilRegistrationChoices({
    players: s.players.map((player) => registrationPlayer(s, player)),
    ring: ring.map((player) => registrationPlayer(s, player)),
    neighbors: neighbors(s, focal).map((player) =>
      registrationPlayer(s, player),
    ) as [P, P],
    kind,
    desiredCount,
  });
}
function removeLastInfo(info: string[], matches: (value: string) => boolean) {
  for (let i = info.length - 1; i >= 0; i--)
    if (matches(info[i])) {
      info.splice(i, 1);
      return;
    }
}
const makeInfo = (
  s: S,
  p: P,
  kind: string,
  random: () => number,
  decision?: StorytellerDecisionOverrides["playerInformation"] extends
    Record<string, infer T> | undefined
    ? T
    : never,
) =>
  sharedStartingInformation({
    players: s.players,
    order: s.order,
    actor: p,
    kind: kind as "washerwoman" | "librarian" | "investigator" | "chef",
    roles,
    random,
    decision,
    abilityWorks: abilityWorks(p),
    isEvil: (player, override) => registersEvil(s, player, random, override),
    evilChoices: (count) => evilRegistrationChoices(s, p, "chef", count),
    registersAs: (player, team) => registersAs(s, player, team, random),
  });
function giveNobleInformation(s: S, p: P, random: () => number) {
  const candidates = s.players.filter((player) => player.id !== p.id);
  const triples: P[][] = [];
  for (let i = 0; i < candidates.length; i++)
    for (let j = i + 1; j < candidates.length; j++)
      for (let k = j + 1; k < candidates.length; k++)
        triples.push([candidates[i], candidates[j], candidates[k]]);
  const accurate = triples.filter(
    (triple) =>
      triple.filter((player) => registersEvil(s, player, random)).length === 1,
  );
  const selected =
    abilityWorks(p) && accurate.length
      ? pick(accurate, random)
      : pick(triples, random);
  p.info.push(
    `Noble: exactly one of ${selected.map((player) => player.name).join(", ")} is evil.`,
  );
}
function queueNight(
  s: S,
  r: () => number,
  storytellerDecisions?: StorytellerDecisionOverrides,
) {
  const tasks: Task[] = [];
  s.players.forEach((p) => {
    p.poisoned = false;
    delete p.poisonedBy;
  });
  for (const id of s.vigormortisPoisonTargets ?? []) {
    const target = s.players.find((player) => player.id === id);
    if (target) target.poisoned = true;
  }
  if (s.cannibalPoisoned) {
    const cannibal = s.players.find((player) => player.realRole === "cannibal");
    if (cannibal) cannibal.poisoned = true;
  }
  s.nightDeaths = [];
  const push = (id: string, k: string) => {
    const p = s.players.find((x) => x.id === id);
    if (p?.alive || (p && s.vigormortisVictims?.includes(p.id)))
      tasks.push({ playerId: id, kind: k });
  };
  const pushRole = (id: string) =>
    s.players.forEach((p) => {
      if (
        (apparentRole(p) === id ||
          (p.realRole === "cannibal" && s.cannibalRole === id)) &&
        !(id === "seamstress" && p.onceUsed)
      )
        push(p.id, id);
    });
  if (s.firstNight) {
    const allMinions = s.players.filter((x) => x.team === "Minion");
    const minions = allMinions.filter((x) => x.realRole !== "marionette");
    const demon = s.players.find((x) => x.team === "Demon");
    if (s.players.length >= 7) {
      for (const p of minions) {
        const otherMinions = minions
          .filter((x) => x.id !== p.id)
          .map((x) => x.name);
        p.info.push(
          `The Demon is ${demon?.name ?? "unknown"}. ${otherMinions.length ? `Your fellow Minion${otherMinions.length === 1 ? "" : "s"}: ${otherMinions.join(", ")}.` : "You are the only Minion."}`,
        );
      }
      for (const p of s.players)
        if (p.team === "Demon")
          p.info.push(
            `Your Minions: ${allMinions.map((x) => x.name).join(", ")}.${s.players.some((x) => x.realRole === "marionette") ? ` The Marionette is ${s.players.find((x) => x.realRole === "marionette")?.name}.` : ""}${s.players.some((x) => x.realRole === "lunatic") ? ` The Lunatic is ${s.players.find((x) => x.realRole === "lunatic")?.name}.` : ""} Possible bluffs: ${s.demonBluffs.map((x) => roleMap[x].name).join(", ")}.`,
          );
    } else if (demon) {
      const specialIdentities = [
        s.players.some((x) => x.realRole === "marionette")
          ? `The Marionette is ${s.players.find((x) => x.realRole === "marionette")?.name}.`
          : "",
        s.players.some((x) => x.realRole === "lunatic")
          ? `The Lunatic is ${s.players.find((x) => x.realRole === "lunatic")?.name}.`
          : "",
      ].filter(Boolean);
      if (specialIdentities.length)
        demon.info.push(specialIdentities.join(" "));
    }
    const lunatic = s.players.find((player) => player.realRole === "lunatic");
    if (lunatic) {
      const fakeMinions = shuffle(
        s.players.filter((player) => player.id !== lunatic.id),
        r,
      ).slice(0, s.players.filter((player) => player.team === "Minion").length);
      const fakeBluffs = shuffle(
        roles.filter(
          (role) => role.team === "Townsfolk" || role.team === "Outsider",
        ),
        r,
      ).slice(0, 3);
      lunatic.info.push(
        `Your Minions: ${fakeMinions.length ? fakeMinions.map((player) => player.name).join(", ") : "none"}. Possible bluffs: ${fakeBluffs.map((role) => role.name).join(", ")}.`,
      );
    }
  }
  pushRole("poisoner");
  if (!s.firstNight) pushRole("monk");
  pushRole("spy");
  if (s.firstNight) {
    for (const p of s.players) {
      if (apparentRole(p) === "noble") giveNobleInformation(s, p, r);
      if (apparentRole(p) === "librarian")
        p.info.push(makeInfo(s, p, "librarian", r));
    }
  }
  for (const id of s.newDemonIds ?? [])
    if (s.players.some((p) => p.id === id && p.alive && p.team === "Demon"))
      tasks.push({ playerId: id, kind: "new-imp-info" });
  if (!s.firstNight)
    for (const p of s.players)
      if (p.realRole === "lunatic") push(p.id, "lunatic");
  if (!s.firstNight)
    for (const p of s.players) if (p.team === "Demon") push(p.id, p.realRole);
  pushRole("empath");
  pushRole("fortune-teller");
  pushRole("seamstress");
  if (!s.firstNight) {
    pushRole("oracle");
    const cannibalNightRoles = new Set([
      "empath",
      "fortune-teller",
      "oracle",
      "monk",
      "seamstress",
      "undertaker",
      "poisoner",
      "spy",
      "lunatic",
    ]);
    const cannibalStartInfoRoles = new Set(["noble", "librarian"]);
    if (
      s.cannibalRole &&
      (cannibalNightRoles.has(s.cannibalRole) ||
        (cannibalStartInfoRoles.has(s.cannibalRole) &&
          !s.cannibalFirstInfoUsed))
    ) {
      const cannibal = s.players.find(
        (p) => p.realRole === "cannibal" && p.alive,
      );
      if (
        cannibal &&
        !tasks.some(
          (task) =>
            task.playerId === cannibal.id && task.kind === s.cannibalRole,
        )
      )
        push(cannibal.id, s.cannibalRole);
    }
  }
  s.queue = tasks;
  s.current = null;
  advanceNight(s, r, storytellerDecisions);
}
function checkWin(s: S) {
  const imp = s.players.find((p) => p.team === "Demon" && p.alive);
  if (!imp) {
    s.winner = "Good";
    s.phase = "finished";
    return true;
  }
  if (alive(s).length <= 2) {
    s.winner = "Evil";
    s.phase = "finished";
    return true;
  }
  return false;
}
function kill(
  s: S,
  p: P,
  by: "demon" | "execution" | "slayer",
  r: () => number,
  storytellerDecisions?: StorytellerDecisionOverrides,
) {
  if (!p.alive) return;
  const protectedFromDemon = (target: P) =>
    sharedProtectedFromDemon(
      target,
      s.players,
      s.nightPicks,
      (player) =>
        player.realRole === "soldier" ||
        (player.realRole === "cannibal" && s.cannibalRole === "soldier"),
      (player) =>
        player.realRole === "monk" ||
        (player.realRole === "cannibal" && s.cannibalRole === "monk"),
    );
  if (by === "demon" && protectedFromDemon(p)) return;
  const cannibalAbilityBeforeDeath = s.cannibalRole;
  const hasMayorAbility = (player: P) =>
    player.realRole === "mayor" ||
    (player.realRole === "cannibal" && s.cannibalRole === "mayor");
  if (by === "demon" && hasMayorAbility(p) && !p.poisoned) {
    const others = s.players.filter((x) => x.id !== p.id);
    p =
      others.find(
        (candidate) =>
          candidate.id === storytellerDecisions?.mayorRedirectTargetId,
      ) ?? pick(others, r);
    if (protectedFromDemon(p)) return;
  }
  if (!p.alive) return;
  p.alive = false;
  const hasPoisonerAbility =
    p.realRole === "poisoner" ||
    (p.realRole === "cannibal" && s.cannibalRole === "poisoner");
  if (hasPoisonerAbility) {
    const retainsVigormortisAbility =
      by === "demon" &&
      p.team === "Minion" &&
      s.players.some(
        (player) =>
          player.alive && player.realRole === "vigormortis" && !player.poisoned,
      );
    sharedClearPoisonerPick(s.players, p.id, retainsVigormortisAbility);
  }
  if (by === "execution") {
    s.priorExecution = p.id;
    const cannibal = s.players.find((player) => player.realRole === "cannibal");
    if (cannibal && cannibal.id !== p.id) {
      s.cannibalRole = p.realRole;
      s.cannibalFirstInfoUsed = false;
      cannibal.onceUsed = false;
    }
    if (
      cannibal &&
      cannibal.id !== p.id &&
      (p.team === "Townsfolk" || p.team === "Outsider")
    ) {
      s.cannibalPoisoned = false;
      cannibal.poisoned = false;
    } else if (
      cannibal &&
      cannibal.id !== p.id &&
      (p.team === "Minion" || p.team === "Demon")
    ) {
      s.cannibalPoisoned = true;
      cannibal.poisoned = true;
    }
  }
  if (by === "demon") {
    s.nightDeaths.push(p.name);
    if (
      p.realRole === "ravenkeeper" ||
      (p.realRole === "drunk" && p.role === "ravenkeeper") ||
      (p.realRole === "cannibal" && s.cannibalRole === "ravenkeeper")
    )
      s.queue.unshift({ playerId: p.id, kind: "ravenkeeper" });
  }
  const saintCheckPlayer =
    p.realRole === "cannibal" && cannibalAbilityBeforeDeath === "saint"
      ? { ...p, realRole: "saint" }
      : p;
  if (sharedSaintWinsEvilOnExecution(saintCheckPlayer, by)) {
    s.winner = "Evil";
    s.phase = "finished";
  }
  if (p.team === "Demon" && by !== "demon") {
    s.winner = "Good";
    s.phase = "finished";
  }
  if (by !== "demon") checkWin(s);
}
function advanceNight(
  s: S,
  r: () => number,
  storytellerDecisions?: StorytellerDecisionOverrides,
) {
  if (s.phase === "finished") return;
  while (s.queue.length) {
    const task = s.queue.shift()!;
    const p = s.players.find((x) => x.id === task.playerId);
    if (
      !p ||
      (!p.alive &&
        task.kind !== "ravenkeeper" &&
        !s.vigormortisVictims?.includes(p.id))
    )
      continue;
    if (task.kind === "new-imp-info") {
      const lunatic = s.players.find((player) => player.realRole === "lunatic");
      p.info.push(
        `You are now the Imp.${lunatic ? ` The Lunatic is ${lunatic.name}.` : ""}`,
      );
      s.newDemonIds = (s.newDemonIds ?? []).filter((id) => id !== p.id);
      continue;
    }
    if (task.kind === "noble") {
      giveNobleInformation(s, p, r);
      if (p.realRole === "cannibal" && s.cannibalRole === "noble")
        s.cannibalFirstInfoUsed = true;
      continue;
    }
    if (
      ["washerwoman", "librarian", "investigator", "chef"].includes(task.kind)
    ) {
      p.info.push(
        makeInfo(
          s,
          p,
          task.kind,
          r,
          storytellerDecisions?.playerInformation?.[p.id],
        ),
      );
      if (p.realRole === "cannibal" && s.cannibalRole === task.kind)
        s.cannibalFirstInfoUsed = true;
      continue;
    }
    if (task.kind === "empath") {
      const [a, b] = neighbors(s, p);
      const chosenCount =
        storytellerDecisions?.playerInformation?.[p.id]?.count;
      const registrationChoices =
        abilityWorks(p) && chosenCount !== undefined
          ? evilRegistrationChoices(s, p, "empath", chosenCount)
          : undefined;
      const count = abilityWorks(p)
        ? sharedEmpathCount({
            neighbors: [registrationPlayer(s, a), registrationPlayer(s, b)],
            random: r,
            registrations: registrationChoices,
          })
        : chosenCount !== undefined && chosenCount >= 0 && chosenCount <= 2
          ? chosenCount
          : Math.floor(r() * 3);
      p.info.push(`Empath (Night ${s.day + 1}): ${count}.`);
      continue;
    }
    if (task.kind === "undertaker") {
      const executed = s.players.find((x) => x.id === s.priorExecution);
      if (executed) {
        let shown = executed.realRole;
        if (!abilityWorks(p)) {
          const chosenRole =
            storytellerDecisions?.playerInformation?.[p.id]?.roleId;
          shown =
            chosenRole && roleMap[chosenRole] ? chosenRole : pick(roles, r).id;
        } else if (executed.realRole === "recluse" && !executed.poisoned) {
          const possibleRoles = byTeam("Minion").concat("imp");
          const selectedRole =
            storytellerDecisions?.playerInformation?.[p.id]?.roleId;
          if (selectedRole === "recluse") shown = "recluse";
          else if (selectedRole && possibleRoles.includes(selectedRole))
            shown = selectedRole;
          else if (r() < 0.5) shown = pick(possibleRoles, r);
        } else if (executed.realRole === "spy" && !executed.poisoned) {
          const possibleRoles = byTeam("Townsfolk").concat(byTeam("Outsider"));
          const selectedRole =
            storytellerDecisions?.playerInformation?.[p.id]?.roleId;
          if (selectedRole === "spy") shown = "spy";
          else if (selectedRole && possibleRoles.includes(selectedRole))
            shown = selectedRole;
          else if (r() < 0.25) shown = pick(possibleRoles, r);
        }
        p.info.push(
          `Undertaker (Night ${s.day + 1}): the executed player was ${roleMap[shown].name}.`,
        );
      }
      continue;
    }
    if (task.kind === "spy") {
      if (abilityWorks(p))
        p.info.push(
          `Grimoire: ${s.players.map((x) => `${x.name} — ${roleMap[x.realRole].name}${x.alive ? "" : " (dead)"}${x.poisoned ? " (poisoned)" : ""}`).join("; ")}`,
        );
      continue;
    }
    if (task.kind === "oracle") {
      const dead = s.players.filter((player) => !player.alive);
      const count = abilityWorks(p)
        ? dead.filter((player) => registersEvil(s, player, r)).length
        : Math.floor(r() * (dead.length + 1));
      p.info.push(
        `Oracle (Night ${s.day + 1}): ${count} dead player${count === 1 ? " is" : "s are"} evil.`,
      );
      continue;
    }
    s.current = task;
    return;
  }
  s.current = null;
  finishNight(s);
}
function finishNight(s: S) {
  if (s.phase === "finished") return;
  s.notices = [];
  if (s.nightDeaths.length)
    s.notices.push(`${s.nightDeaths.join(" and ")} died during the night.`);
  else s.notices.push("No one died during the night.");
  if (!checkWin(s)) {
    s.phase = "day";
    s.day = Math.max(1, s.day + 1);
    s.dayStage = "discussion";
    s.discussionEndsAt = Date.now() + 5 * 60 * 1000;
    s.executedToday = false;
    s.botNominationsDecided = [];
    s.notices.push("The town gathers. Discussion begins.");
  }
  s.firstNight = false;
  s.priorExecution = null;
  s.current = null;
  s.attackResolved = false;
}
function startNight(s: S, r: () => number) {
  if (s.phase === "finished") return;
  if (
    sharedMayorWinsAtThree({
      players: s.players,
      executedToday: s.executedToday,
      hasMayorAbility: (player) =>
        player.realRole === "mayor" ||
        (player.realRole === "cannibal" && s.cannibalRole === "mayor"),
    })
  ) {
    s.winner = "Good";
    s.phase = "finished";
    s.notices.push("The Mayor's ability ends the game. Good wins.");
    return;
  }
  s.phase = "night";
  s.dayStage = null;
  s.nominationStage = null;
  s.nominationEndsAt = null;
  s.discussionEndsAt = null;
  s.nominations = [];
  s.nominationResults = [];
  s.executionBlock = null;
  s.executionBlockVotes = 0;
  s.executionBlockTied = false;
  s.nominatedBy = [];
  s.botNominationsDecided = [];
  s.botVotesDecided = [];
  s.votes = {};
  s.voteChoices = {};
  s.voteOrder = [];
  s.voteCursor = 0;
  s.currentVoterId = null;
  s.currentNominee = null;
  s.voteTurnEndsAt = null;
  s.nightPicks = {};
  s.attackResolved = false;
  queueNight(s, r);
}
function project(s: S, id: string): PlayerPrivateView | null {
  const p = s.players.find((x) => x.id === id);
  if (!p) return null;
  const role = roleMap[p.role];
  const currentVoterId = nextVotePlayerId(s);
  const voteSeatIndex = voteOrder(s).indexOf(id);
  const voteCursor =
    s.voteCursor ??
    (currentVoterId
      ? voteOrder(s).indexOf(currentVoterId)
      : voteOrder(s).length);
  const canStillVote = voteSeatIndex >= voteCursor;
  const voteChoice = voteChoices(s)[id];
  const info = [...p.info];
  if (!p.alive && s.phase === "night") {
    const executed = s.players.find((x) => x.id === s.priorExecution);
    if (p.realRole === "undertaker" && executed) {
      const prefix = `Undertaker: the executed player was ${roleMap[executed.realRole].name}.`;
      removeLastInfo(
        info,
        (value) =>
          value === prefix ||
          value.startsWith(`Undertaker (Night ${s.day + 1}):`),
      );
    }
    if (p.realRole === "empath")
      removeLastInfo(
        info,
        (value) =>
          /^Empath: \d+\.$/.test(value) ||
          value.startsWith(`Empath (Night ${s.day + 1}):`),
      );
    if (p.realRole === "fortune-teller")
      removeLastInfo(info, (value) =>
        value.startsWith(`Fortune Teller (Night ${s.day + 1}):`),
      );
  }
  if (!p.alive && s.phase === "day") {
    const notices = s.notices ?? [];
    const latestDawn = notices.reduce(
      (found, value, index) =>
        value.includes("died during the night.") ? index : found,
      -1,
    );
    const latestDayStart = notices.reduce(
      (found, value, index) =>
        value.includes("Discussion begins.") ? index : found,
      -1,
    );
    const diedThisNight =
      (s.nightDeaths ?? []).includes(p.name) ||
      (latestDawn > latestDayStart && notices[latestDawn].includes(p.name));
    if (diedThisNight) {
      let executedPlayer: P | undefined;
      for (let i = latestDayStart + 1; i < latestDawn; i++)
        executedPlayer =
          s.players.find((candidate) =>
            notices[i].includes(`${candidate.name} is executed.`),
          ) ?? executedPlayer;
      if (p.realRole === "undertaker" && executedPlayer)
        removeLastInfo(
          info,
          (value) =>
            value ===
              `Undertaker: the executed player was ${roleMap[executedPlayer!.realRole].name}.` ||
            value.startsWith(`Undertaker (Night ${s.day}):`),
        );
      if (p.realRole === "empath")
        removeLastInfo(
          info,
          (value) =>
            /^Empath: \d+\.$/.test(value) ||
            value.startsWith(`Empath (Night ${s.day}):`),
        );
      if (p.realRole === "fortune-teller")
        removeLastInfo(info, (value) =>
          value.startsWith(`Fortune Teller (Night ${s.day}):`),
        );
    }
  }
  const actions: PlayerPrivateView["actions"] = [];
  let prompt: string | null = null;
  const add = (label: string, command: GameCommand) =>
    actions.push({
      id: `${String(command.type)}-${JSON.stringify(command)}`,
      label,
      command,
    });
  if (s.phase === "night" && s.current?.playerId === id) {
    const k = s.current.kind;
    prompt = `Night action: ${k.replaceAll("-", " ")}.`;
    const targets = s.players.filter(
      (x) =>
        x.id !== id ||
        [
          "imp",
          "fang-gu",
          "vigormortis",
          "lunatic",
          "ravenkeeper",
          "poisoner",
        ].includes(k),
    );
    if (
      [
        "poisoner",
        "monk",
        "imp",
        "fang-gu",
        "vigormortis",
        "lunatic",
        "ravenkeeper",
      ].includes(k)
    )
      for (const t of targets)
        add(
          `${["imp", "fang-gu", "vigormortis", "lunatic"].includes(k) ? "Choose to kill " : k === "monk" ? "Protect " : k === "poisoner" ? "Poison " : "Learn about "}${t.name}`,
          { type: "NIGHT_CHOOSE", targetPlayerId: t.id },
        );
    if (k === "fortune-teller")
      for (const a of s.players)
        for (const b of s.players)
          if (a.id !== b.id)
            add(`Check ${a.name} + ${b.name}`, {
              type: "NIGHT_CHOOSE",
              targetPlayerId: a.id,
              secondTargetPlayerId: b.id,
            });
    if (k === "seamstress" && !p.onceUsed)
      add("Save Seamstress ability for another night", {
        type: "SEAMSTRESS_SKIP",
      } as GameCommand);
    if (k === "seamstress" && !p.onceUsed)
      for (const first of s.players.filter((player) => player.id !== p.id))
        for (const second of s.players.filter(
          (player) => player.id !== p.id && player.id !== first.id,
        ))
          add(`Compare ${first.name} + ${second.name}`, {
            type: "NIGHT_CHOOSE",
            targetPlayerId: first.id,
            secondTargetPlayerId: second.id,
          });
  }
  if (s.phase === "day" && p.alive) {
    const hasSlayerAbility =
      p.role === "slayer" ||
      (p.realRole === "cannibal" && s.cannibalRole === "slayer");
    if (hasSlayerAbility && !p.onceUsed) {
      for (const t of s.players)
        add(`Slay ${t.name}`, { type: "SLAYER_SHOT", targetPlayerId: t.id });
    } else if (!hasSlayerAbility && p.role !== "slayer") {
      for (const t of s.players)
        add(`Pretend to slay ${t.name}`, {
          type: "SLAYER_SHOT",
          targetPlayerId: t.id,
        });
    }
    if (
      !s.currentNominee &&
      !s.executedToday &&
      (s.dayStage ?? "nominations") === "nominations"
    )
      for (const t of s.players.filter((x) => !s.nominations.includes(x.id)))
        add(`Nominate ${t.name}${t.alive ? "" : " (dead)"}`, {
          type: "NOMINATE",
          nomineeId: t.id,
        });
  }
  if (
    s.phase === "day" &&
    s.currentNominee &&
    ((s.nominationStage ?? "voting") === "countdown" ||
      (s.nominationStage ?? "voting") === "voting") &&
    canStillVote &&
    (p.alive || p.ghostVote)
  ) {
    const masterId = s.nightPicks[p.id]?.[0];
    const canVoteYes =
      p.realRole !== "butler" ||
      !p.alive ||
      p.poisoned ||
      (masterId !== undefined && s.votes[masterId] === true);
    if (voteChoice === "yes")
      add("Lower hand", {
        type: "VOTE",
        vote: false,
        nomineeId: s.currentNominee,
      });
    else if (canVoteYes)
      add(p.alive ? "Raise hand to vote yes" : "Use ghost vote: yes", {
        type: "VOTE",
        vote: true,
        nomineeId: s.currentNominee,
      });
    if (p.isBot)
      add("Keep hand down (no)", {
        type: "VOTE",
        vote: false,
        nomineeId: s.currentNominee,
      });
  }
  if (s.phase === "day" && p.isHost) {
    if (!s.currentNominee && s.dayStage === "discussion")
      add("Start nominations early", { type: "OPEN_NOMINATIONS" });
    else if (
      s.currentNominee &&
      (s.nominationStage === "accusation" || s.nominationStage === "defense")
    )
      add(
        s.nominationStage === "accusation"
          ? "End accusation early"
          : "End defence early",
        {
          type: "ADVANCE_NOMINATION",
          nomineeId: s.currentNominee,
          stage: s.nominationStage,
          early: true,
        },
      );
    else if (!s.currentNominee && s.dayStage === "nominations")
      add("Close nominations and begin night", { type: "CLOSE_NOMINATIONS" });
  }
  if (
    s.phase === "day" &&
    s.currentNominee &&
    (s.nominationStage ?? "voting") !== "voting"
  ) {
    prompt =
      s.nominationStage === "accusation"
        ? `${s.players.find((x) => x.id === s.nominationCursor)?.name ?? "The nominator"} has one minute to make their accusation.`
        : s.nominationStage === "defense"
          ? `${s.players.find((x) => x.id === s.currentNominee)?.name ?? "The nominee"} has one minute to defend.`
          : `Voting starts in five seconds. You may raise your hand now; it stays changeable until your seat is passed in the clockwise sweep.`;
  }
  if (
    s.phase === "day" &&
    s.currentNominee &&
    (s.nominationStage ?? "voting") === "voting"
  ) {
    const currentVoter = s.players.find((x) => x.id === currentVoterId);
    if (!p.alive && !p.ghostVote)
      prompt = "You have no ghost vote remaining, so your seat is skipped.";
    else if (voteSeatIndex < voteCursor)
      prompt = `Your seat has been passed. Your vote is final.`;
    else if (voteChoice === "yes")
      prompt =
        currentVoterId === id
          ? "Your hand is raised. The Storyteller is counting your seat now."
          : "Your hand is raised. You can lower it until the Storyteller passes your seat.";
    else if (currentVoterId === id)
      prompt =
        p.realRole === "butler" &&
        !p.poisoned &&
        s.nightPicks[p.id]?.[0] &&
        s.votes[s.nightPicks[p.id]![0]] !== true
          ? "Your seat is being counted. Keep your hand down for no; raise it only if your Master has their hand raised or has already voted yes."
          : "Your seat is being counted. Raise your hand to vote yes; if it stays down when the Storyteller passes, it counts as no.";
    else
      prompt = `You may raise your hand early or wait. You can lower it until your seat is passed. No button is needed for a no vote. Voting proceeds clockwise, starting with the nominee; ${currentVoter?.name ?? "the next player"} is being counted now.`;
  } else if (s.phase === "day" && p.alive) {
    prompt =
      s.dayStage === "discussion"
        ? "Discussion time is open. Nominations begin when the timer ends, or the host can open them early."
        : s.executedToday
          ? "An execution has ended the day. Night is beginning."
          : s.nominatedBy.includes(id)
            ? "You have used your nomination for today. Wait for another player to nominate."
            : s.executionBlock
              ? `${s.players.find((x) => x.id === s.executionBlock)?.name} is on the block with ${s.executionBlockVotes} votes. Nominations continue; a later nominee needs more votes to replace them.`
              : s.executionBlockTied
                ? "The leading nomination votes are tied, so nobody is on the block. Nominations continue."
                : "Choose a player to nominate. The top vote getter is executed when nominations close.";
  }
  return {
    role: {
      id: p.role,
      name: role.name,
      team: role.team,
      ability: role.ability,
    },
    information: [...new Set(info)],
    prompt,
    actions,
  };
}
export const madnessBrewing: GameRuleset = {
  id: "madness-brewing",
  name: "Madness Brewing",
  version: "1.0.0",
  minPlayers: 5,
  maxPlayers: 15,
  createInitialState(
    participants,
    random,
    options?: GameInitializationOptions,
  ) {
    const n = participants.length,
      setup = counts[n];
    if (!setup) throw new Error("Madness Brewing supports 5–15 players.");
    let [nt, no] = setup;
    const [, , nm] = setup;
    const chosen = options?.roleLineup ? [...options.roleLineup] : [];
    if (options?.roleLineup) {
      if (!isValidMadnessBrewingLineup(n, chosen)) {
        throw new Error("The selected Madness Brewing lineup is invalid.");
      }
    } else {
      for (let i = 0; i < nm; i++)
        chosen.push(
          pick(
            byTeam("Minion").filter((x) => !chosen.includes(x)),
            random,
          ),
        );
      const demon = pick(byTeam("Demon"), random);
      chosen.push(demon);
      const outsiderModifier = sharedOutsiderSetupModifier({
        minionRoleIds: chosen,
        demonRoleId: demon,
        demonModifiers: { "fang-gu": 1, vigormortis: -1 },
      });
      no += outsiderModifier;
      nt -= outsiderModifier;
      for (let i = 0; i < nt; i++)
        chosen.push(
          pick(
            byTeam("Townsfolk").filter((x) => !chosen.includes(x)),
            random,
          ),
        );
      for (let i = 0; i < no; i++)
        chosen.push(
          pick(
            byTeam("Outsider").filter((x) => !chosen.includes(x)),
            random,
          ),
        );
      if (chosen.length < n) chosen.push("drunk");
    }
    const assigned = shuffle(chosen, random);
    const players = participants.map((u, i) => {
      const realRole = assigned[i];
      let role = realRole,
        drunkAs: string | undefined;
      if (realRole === "drunk") {
        const availableBeliefs = byTeam("Townsfolk").filter(
          (townsfolk) => !chosen.includes(townsfolk),
        );
        const legalBeliefs = availableBeliefs.length
          ? availableBeliefs
          : byTeam("Townsfolk");
        drunkAs = legalBeliefs.includes(options?.drunkBelievedRole ?? "")
          ? options!.drunkBelievedRole!
          : pick(legalBeliefs, random);
        role = drunkAs;
      } else if (realRole === "lunatic") {
        const demonRoles = chosen.filter(
          (roleId) => roleMap[roleId]?.team === "Demon",
        );
        role = demonRoles.includes(options?.lunaticBelievedDemon ?? "")
          ? options!.lunaticBelievedDemon!
          : pick(demonRoles, random);
      } else if (realRole === "marionette") {
        const goodRoles = byTeam("Townsfolk").concat(byTeam("Outsider"));
        role = goodRoles.includes(options?.marionetteBelievedRole ?? "")
          ? options!.marionetteBelievedRole!
          : pick(goodRoles, random);
      }
      const definition = roleMap[realRole];
      return {
        id: u.id,
        name: u.displayName,
        isHost: u.isHost,
        isBot: u.isBot === true,
        alive: true,
        role,
        realRole,
        team: definition.team,
        drunkAs,
        poisoned: false,
        onceUsed: false,
        ghostVote: true,
        info: [],
        redHerring: false,
      } as P;
    });
    const goodPlayers = players.filter(
      (player) => player.team === "Townsfolk" || player.team === "Outsider",
    );
    const redHerring =
      goodPlayers.find((player) => player.id === options?.redHerringPlayerId) ??
      (goodPlayers.length ? pick(goodPlayers, random) : undefined);
    if (redHerring) redHerring.redHerring = true;
    const order = shuffle(
      players.map((player) => player.id),
      random,
    );
    const marionette = players.find(
      (player) => player.realRole === "marionette",
    );
    const demon = players.find((player) => player.team === "Demon");
    if (marionette && demon && players.length > 2) {
      const rest = order.filter(
        (id) => id !== marionette.id && id !== demon.id,
      );
      const demonIndex = Math.floor(random() * (rest.length + 1));
      rest.splice(demonIndex, 0, demon.id);
      const insertAfterDemon = random() < 0.5;
      const arranged = [...rest];
      arranged.splice(
        arranged.indexOf(demon.id) + Number(insertAfterDemon),
        0,
        marionette.id,
      );
      order.splice(0, order.length, ...arranged);
    }
    const s: S = {
      players,
      order,
      day: 0,
      phase: "night",
      dayStage: null,
      nominationStage: null,
      nominationEndsAt: null,
      discussionEndsAt: null,
      voteTurnEndsAt: null,
      firstNight: true,
      queue: [],
      current: null,
      attackResolved: false,
      nightDeaths: [],
      newDemonIds: [],
      nightPicks: {},
      priorExecution: null,
      executedToday: false,
      nominations: [],
      nominationResults: [],
      executionBlock: null,
      executionBlockVotes: 0,
      executionBlockTied: false,
      nominatedBy: [],
      botNominationsDecided: [],
      botVotesDecided: [],
      votes: {},
      voteChoices: {},
      voteOrder: [],
      voteCursor: 0,
      currentVoterId: null,
      currentNominee: null,
      nominationCursor: null,
      nominationUsed: false,
      virginSpent: false,
      notices: [],
      winner: null,
      demonBluffs: (() => {
        const rolesInPlay = new Set(
          players.map((player) =>
            player.realRole === "drunk" ? player.drunkAs : player.realRole,
          ),
        );
        const available = byTeam("Townsfolk").filter(
          (role) => !rolesInPlay.has(role),
        );
        const requested = options?.demonBluffs;
        if (
          requested?.length === 3 &&
          new Set(requested).size === 3 &&
          requested.every((role) => available.includes(role))
        )
          return [...requested];
        return shuffle(available, random).slice(0, 3);
      })(),
      aiEnabled: options?.aiEnabled === true,
      fangGuJumped: false,
      lunaticChoices: {},
      vigormortisVictims: [],
      cannibalRole: null,
      cannibalPoisoned: false,
      cannibalFirstInfoUsed: false,
    };
    queueNight(s, random, options?.storytellerDecisions);
    return state(s);
  },
  applyCommand(
    current,
    actor,
    command,
    random,
    storytellerDecisions,
  ): GameTransition {
    const s = JSON.parse(JSON.stringify(current.secretState)) as S;
    if (storytellerDecisions?.aiFailed) s.aiEnabled = false;
    s.nominationStage ??= s.currentNominee ? "voting" : null;
    s.nominationEndsAt ??= null;
    s.attackResolved ??= false;
    s.nightDeaths ??= [];
    s.newDemonIds ??= [];
    s.nominationResults ??= [];
    s.executionBlock ??= null;
    s.executionBlockVotes ??= 0;
    s.executionBlockTied ??= false;
    if (!s.voteChoices)
      s.voteChoices = Object.fromEntries(
        Object.entries(s.votes ?? {}).map(([id, vote]) => [
          id,
          vote ? "yes" : "no",
        ]),
      );
    s.voteOrder ??= [];
    s.voteCursor ??= 0;
    s.currentVoterId ??= null;
    if (s.currentNominee && !s.voteOrder.length) {
      const nomineeSeat = s.order.indexOf(s.currentNominee);
      s.voteOrder = s.order
        .slice(nomineeSeat)
        .concat(s.order.slice(0, nomineeSeat));
    }
    if (s.currentNominee && s.nominationStage === "voting" && !s.currentVoterId)
      advanceVoteCursor(s);
    s.botNominationsDecided ??= [];
    s.botVotesDecided ??= [];
    if (
      s.currentNominee &&
      s.nominationStage === "voting" &&
      s.voteTurnEndsAt == null
    )
      s.voteTurnEndsAt = Date.now() - 1;
    const p = s.players.find((x) => x.id === actor.id);
    if (!p) fail("NOT_PLAYER", "You are not in this game.");
    if (
      (command as GameCommand & { type: string }).type === "SEAMSTRESS_SKIP"
    ) {
      if (
        s.phase !== "night" ||
        s.current?.playerId !== p.id ||
        s.current.kind !== "seamstress" ||
        p.onceUsed
      )
        fail(
          "NOT_YOUR_TURN",
          "There is no Seamstress ability to save right now.",
        );
      advanceNight(s, random, storytellerDecisions);
      return {
        state: state(s),
        eventType: "night_action",
        eventPayload: { kind: "seamstress-skip", actorId: p.id },
      };
    }
    if (command.type === "NIGHT_CHOOSE") {
      if (s.phase !== "night" || s.current?.playerId !== p.id)
        fail("NOT_YOUR_TURN", "There is no night action waiting for you.");
      const task = s.current;
      const target = s.players.find((x) => x.id === command.targetPlayerId);
      if (!target) fail("BAD_TARGET", "That player is not in this game.");
      const k = task.kind;
      if ((k === "monk" || k === "seamstress") && target.id === p.id)
        fail("BAD_TARGET", "Choose another player.");
      if (k === "fortune-teller") {
        const second = s.players.find(
          (x) => x.id === command.secondTargetPlayerId,
        );
        if (!second || second.id === target.id)
          fail("BAD_TARGET", "Choose two different players.");
        const yes = sharedFortuneTellerResult({
          targets: [
            registrationPlayer(s, target),
            registrationPlayer(s, second),
          ],
          demonRoleIds: roles
            .filter((role) => role.team === "Demon")
            .map((role) => role.id),
          redHerringIds: s.players
            .filter((player) => player.redHerring)
            .map((player) => player.id),
          impaired: !abilityWorks(p),
          goodMayRegisterAsDemon: false,
          resultOverride: storytellerDecisions?.fortuneTellerResult,
          random,
        });
        p.info.push(
          `Fortune Teller (Night ${s.day + 1}): ${yes ? "yes" : "no"}.`,
        );
      } else if (k === "seamstress") {
        const second = s.players.find(
          (x) => x.id === command.secondTargetPlayerId,
        );
        if (!second || second.id === target.id || second.id === p.id)
          fail(
            "BAD_TARGET",
            "Choose two different players other than yourself.",
          );
        p.onceUsed = true;
        const sameAlignment = (player: P) =>
          registersEvil(s, player, random) === registersEvil(s, target, random);
        const result = abilityWorks(p) ? sameAlignment(second) : random() < 0.5;
        p.info.push(
          `Seamstress (Night ${s.day + 1}): ${result ? "same" : "different"} alignment.`,
        );
      } else if (k === "ravenkeeper") {
        const revealedRole = sharedRavenkeeperRevealRole({
          actualRole: registrationPlayer(s, target).realRole,
          target: registrationPlayer(s, target),
          impaired: !abilityWorks(p),
          allRoleIds: roles.map((role) => role.id),
          recluseRoleIds: byTeam("Minion").concat(byTeam("Demon")),
          spyRoleIds: byTeam("Townsfolk").concat(byTeam("Outsider")),
          override: storytellerDecisions?.ravenkeeperRevealRole,
          random,
        });
        p.info.push(
          `Ravenkeeper: ${target.name} is ${roleMap[revealedRole].name}.`,
        );
      } else if (k === "poisoner") {
        sharedApplyPoisonerPick(s.players, p.id, target.id, abilityWorks(p));
        s.nightPicks[p.id] = [target.id];
      } else if (k === "lunatic") {
        s.lunaticChoices ??= {};
        s.lunaticChoices[p.id] = target.id;
        s.nightPicks[p.id] = [target.id];
        const demon = s.players.find(
          (player) => player.team === "Demon" && player.alive,
        );
        if (demon) {
          demon.info.push(
            `The Lunatic ${p.name} chose to kill ${target.name} tonight.`,
          );
        }
      } else if (["imp", "fang-gu", "vigormortis"].includes(k)) {
        s.nightPicks[p.id] = [target.id];
        if (abilityWorks(p)) {
          if (k === "imp" && target.id === p.id) {
            const protectedFromMonk = protectedFromDemonPlayer(s, target);
            if (!protectedFromMonk) {
              const next = s.players.find(
                (x) => x.team === "Minion" && x.alive && x.id !== p.id,
              );
              p.alive = false;
              s.nightDeaths.push(p.name);
              if (next) {
                sharedPromoteToImp(next);
                s.newDemonIds.push(next.id);
                s.queue.unshift({ playerId: next.id, kind: "new-imp-info" });
              } else {
                s.winner = "Good";
                s.phase = "finished";
                s.notices.push(`${p.name} died during the night.`);
              }
            }
          } else if (
            k === "fang-gu" &&
            target.alive &&
            target.team === "Outsider" &&
            !s.fangGuJumped
          ) {
            const protectedByMonk = protectedFromDemonPlayer(s, target);
            if (!protectedByMonk) {
              p.alive = false;
              s.nightDeaths.push(p.name);
              target.realRole = "fang-gu";
              target.role = "fang-gu";
              target.team = "Demon";
              s.fangGuJumped = true;
              if (!checkWin(s)) {
                const lunatic = s.players.find(
                  (player) => player.realRole === "lunatic",
                );
                const nextDemonInfo = `You are now the Fang Gu.${lunatic ? ` The Lunatic is ${lunatic.name}.` : ""}`;
                target.info.push(nextDemonInfo);
              }
            } else {
              kill(s, target, "demon", random, storytellerDecisions);
            }
          } else {
            kill(s, target, "demon", random, storytellerDecisions);
            if (
              k === "vigormortis" &&
              target.team === "Minion" &&
              !target.alive
            ) {
              s.vigormortisVictims ??= [];
              s.vigormortisPoisonTargets ??= [];
              s.vigormortisVictims.push(target.id);
              const townsfolkNeighbors = closestTownsfolkNeighbors(s, target);
              const poisonTarget = townsfolkNeighbors.length
                ? pick(townsfolkNeighbors, random)
                : undefined;
              if (
                poisonTarget &&
                !s.vigormortisPoisonTargets.includes(poisonTarget.id)
              )
                s.vigormortisPoisonTargets.push(poisonTarget.id);
            }
          }
        }
      } else {
        s.nightPicks[p.id] = [target.id];
      }
      advanceNight(s, random, storytellerDecisions);
      return {
        state: state(s),
        eventType: "night_action",
        eventPayload: { kind: k, actorId: p.id },
      };
    }
    if (command.type === "OPEN_NOMINATIONS") {
      if (s.phase !== "day" || s.currentNominee || s.dayStage !== "discussion")
        fail("INVALID_PHASE", "Nominations cannot be opened right now.");
      const deadline = s.discussionEndsAt ?? 0;
      if (!actor.isHost && Date.now() < deadline)
        fail(
          "HOST_REQUIRED",
          "Only the host can start nominations before the discussion timer ends.",
        );
      s.dayStage = "nominations";
      s.discussionEndsAt = null;
      s.notices.push("The discussion timer ends. Nominations are now open.");
      return {
        state: state(s),
        eventType: "nominations_opened",
        eventPayload: { day: s.day },
      };
    }
    if (command.type === "BOT_SKIP_NOMINATION") {
      if (
        !actor.isBot ||
        !p.isBot ||
        !p.alive ||
        s.phase !== "day" ||
        s.currentNominee ||
        (s.dayStage ?? "nominations") !== "nominations" ||
        s.botNominationsDecided.includes(p.id) ||
        s.nominatedBy.includes(p.id)
      )
        fail("INVALID_BOT_ACTION", "This bot cannot pass on a nomination now.");
      s.botNominationsDecided.push(p.id);
      s.notices.push(`${p.name} decided not to nominate today.`);
      return {
        state: state(s),
        eventType: "bot_nomination_passed",
        eventPayload: { botId: p.id },
      };
    }
    if (command.type === "NOMINATE") {
      if (
        s.phase !== "day" ||
        !p.alive ||
        s.executedToday ||
        s.currentNominee ||
        (s.dayStage ?? "nominations") !== "nominations"
      )
        fail("INVALID_PHASE", "Nominations are not open right now.");
      const target = s.players.find((x) => x.id === command.nomineeId);
      if (
        !target ||
        s.nominatedBy.includes(p.id) ||
        s.nominations.includes(target.id)
      )
        fail("INVALID_NOMINATION", "That nomination is not allowed.");
      s.nominatedBy.push(p.id);
      if (p.isBot && !s.botNominationsDecided.includes(p.id))
        s.botNominationsDecided.push(p.id);
      s.nominations.push(target.id);
      s.currentNominee = target.id;
      s.nominationStage = "accusation";
      s.nominationEndsAt = Date.now() + 60_000;
      s.voteTurnEndsAt = null;
      s.currentVoterId = null;
      s.botVotesDecided = [];
      s.nominationCursor = p.id;
      s.votes = {};
      s.voteChoices = {};
      const nomineeSeat = s.order.indexOf(target.id);
      s.voteOrder = s.order
        .slice(nomineeSeat)
        .concat(s.order.slice(0, nomineeSeat));
      s.voteCursor = 0;
      s.notices.push(
        `${p.name} nominated ${target.name}${target.alive ? "" : " (dead)"}.`,
      );
      const virgin = s.players.find(
        (x) =>
          x.id === target.id &&
          (x.realRole === "virgin" ||
            (x.realRole === "cannibal" && s.cannibalRole === "virgin")),
      );
      const virginSpent =
        virgin?.realRole === "cannibal" ? virgin.onceUsed : s.virginSpent;
      if (virgin?.alive && !virginSpent) {
        const nominee = p;
        const registersAsTownsfolk =
          nominee.team === "Townsfolk" ||
          ((nominee.realRole === "spy" ||
            (nominee.realRole === "cannibal" && s.cannibalRole === "spy")) &&
            abilityWorks(nominee) &&
            (storytellerDecisions?.spyVirginRegistersTownsfolk ??
              random() < 0.25));
        if (registersAsTownsfolk && abilityWorks(virgin)) {
          if (virgin.realRole === "cannibal") virgin.onceUsed = true;
          else s.virginSpent = true;
          s.executedToday = true;
          kill(s, nominee, "execution", random);
          s.currentNominee = null;
          s.currentVoterId = null;
          s.voteOrder = [];
          s.voteCursor = 0;
          s.nominationStage = null;
          s.nominationEndsAt = null;
          s.voteTurnEndsAt = null;
          s.notices.push(
            `${nominee.name} was executed immediately after nominating ${target.name}, the Virgin.`,
          );
          checkWin(s);
          if (!s.winner) startNight(s, random);
        }
      }
      return {
        state: state(s),
        eventType: "nomination",
        eventPayload: { nomineeId: target.id, by: p.id },
      };
    }
    if (command.type === "ADVANCE_NOMINATION") {
      if (s.phase !== "day" || !s.currentNominee || !s.nominationStage)
        fail("INVALID_PHASE", "There is no nomination discussion to advance.");
      if (
        command.nomineeId !== s.currentNominee ||
        command.stage !== s.nominationStage
      )
        fail(
          "NOMINATION_STAGE_CHANGED",
          "This nomination stage has already changed.",
        );
      const early = command.early === true;
      if (early && (!actor.isHost || s.nominationStage === "countdown"))
        fail(
          "HOST_REQUIRED",
          "Only the host can end the accusation or defence early.",
        );
      if (!early && Date.now() < (s.nominationEndsAt ?? 0))
        fail(
          "NOMINATION_TIMER_ACTIVE",
          "This speaking or countdown timer is still running.",
        );
      if (s.nominationStage === "accusation") {
        s.nominationStage = "defense";
        s.nominationEndsAt = Date.now() + 60_000;
      } else if (s.nominationStage === "defense") {
        s.nominationStage = "countdown";
        s.nominationEndsAt = Date.now() + 5_000;
      } else if (s.nominationStage === "countdown") {
        s.nominationStage = "voting";
        s.nominationEndsAt = null;
        s.voteCursor = 0;
        advanceVoteCursor(s);
        s.voteTurnEndsAt = Date.now() + 3_000;
      }
      return {
        state: state(s),
        eventType: "nomination_stage_advanced",
        eventPayload: { nomineeId: s.currentNominee, stage: s.nominationStage },
      };
    }
    if (command.type === "VOTE") {
      const voterIndex = s.voteOrder.indexOf(p.id);
      if (
        s.phase !== "day" ||
        !s.currentNominee ||
        (s.nominationStage !== "voting" && s.nominationStage !== "countdown") ||
        voterIndex < s.voteCursor ||
        (!p.alive && !p.ghostVote)
      )
        fail(
          "INVALID_VOTE",
          "Your seat has already been passed, or you are not eligible to vote.",
        );
      if (command.vote !== true && command.vote !== false)
        fail("INVALID_VOTE", "Raise or lower your hand to vote.");
      if (
        typeof command.nomineeId === "string" &&
        command.nomineeId !== s.currentNominee
      )
        fail("VOTE_CHANGED", "That nomination has already moved on.");
      const masterId = s.nightPicks[p.id]?.[0];
      if (
        command.vote === true &&
        p.realRole === "butler" &&
        p.alive &&
        !p.poisoned &&
        (!masterId || s.votes[masterId] !== true)
      )
        fail(
          "BUTLER_VOTE",
          "You may raise your hand only when your Master has their hand raised or has already voted yes.",
        );
      if (command.vote) {
        s.voteChoices[p.id] = "yes";
        s.votes[p.id] = true;
      } else {
        delete s.voteChoices[p.id];
        delete s.votes[p.id];
      }
      if (p.isBot) {
        s.botVotesDecided ??= [];
        if (!s.botVotesDecided.includes(p.id)) s.botVotesDecided.push(p.id);
      }
      return {
        state: state(s),
        eventType: "vote",
        eventPayload: { actorId: p.id, raised: command.vote },
      };
    }
    if (command.type === "ADVANCE_VOTE") {
      if (s.phase !== "day" || !s.currentNominee || !s.currentVoterId)
        fail("INVALID_PHASE", "There is no active vote seat to pass.");
      if (
        typeof command.nomineeId === "string" &&
        command.nomineeId !== s.currentNominee
      )
        fail("VOTE_CHANGED", "That nomination has already moved on.");
      if (
        typeof command.playerId === "string" &&
        command.playerId !== s.currentVoterId
      )
        fail("VOTE_SEAT_PASSED", "That vote seat has already been passed.");
      if (s.nominationStage !== "voting")
        fail(
          "VOTE_TIMER_ACTIVE",
          "The nomination discussion and countdown must finish before voting.",
        );
      if (Date.now() < (s.voteTurnEndsAt ?? 0))
        fail("VOTE_TIMER_ACTIVE", "The current seat is still being counted.");
      const passedId = s.currentVoterId;
      const passed = s.players.find((player) => player.id === passedId);
      if (passed?.alive === false && passed.ghostVote && s.votes[passedId])
        passed.ghostVote = false;
      const wasRaised = Boolean(s.votes[passedId]);
      s.voteCursor++;
      advanceVoteCursor(s);
      if (!s.currentVoterId) settleVote(s, s.currentNominee);
      else s.voteTurnEndsAt = Date.now() + 3000;
      return {
        state: state(s),
        eventType: "vote_seat_passed",
        eventPayload: { playerId: passedId, raised: wasRaised },
      };
    }
    if (command.type === "SLAYER_SHOT") {
      const hasSlayerAbility =
        p.role === "slayer" ||
        (p.realRole === "cannibal" && s.cannibalRole === "slayer");
      if (s.phase !== "day" || !p.alive || (hasSlayerAbility && p.onceUsed))
        fail("SLAYER_UNAVAILABLE", "Your Slayer ability is unavailable.");
      const target = s.players.find((x) => x.id === command.targetPlayerId);
      if (!target) fail("BAD_TARGET", "That player is not in this game.");
      const isSlayer = hasSlayerAbility;
      if (isSlayer) p.onceUsed = true;
      const slayWorks = isSlayer && abilityWorks(p);
      const isDemon = sharedSlayerTargetIsDemon({
        target: registrationPlayer(s, target),
        demonRoleIds: roles
          .filter((role) => role.team === "Demon")
          .map((role) => role.id),
        slayerAbilityWorks: slayWorks,
        recluseAsDemon: storytellerDecisions?.slayerRecluseAsDemon,
        random,
      });
      if (slayWorks && isDemon) kill(s, target, "slayer", random);
      s.notices.push(
        `${p.name} used the Slayer ability on ${target.name}${slayWorks && isDemon ? " and they died" : ""}.`,
      );
      checkWin(s);
      return {
        state: state(s),
        eventType: "slayer_shot",
        eventPayload: { actorId: p.id },
      };
    }
    if (command.type === "CLOSE_NOMINATIONS") {
      if (
        !actor.isHost ||
        s.phase !== "day" ||
        s.currentNominee ||
        (s.dayStage ?? "nominations") !== "nominations"
      )
        fail(
          "NOT_ALLOWED",
          "Only the room creator can close nominations after they have opened.",
        );
      if (s.executionBlock) {
        const target = s.players.find((x) => x.id === s.executionBlock)!;
        if (target.alive) {
          s.executedToday = true;
          kill(s, target, "execution", random);
          s.notices.push(
            `${target.name} is executed with ${s.executionBlockVotes} votes.`,
          );
          checkWin(s);
        } else
          s.notices.push(
            `${target.name} was on the block but is already dead; no execution occurs.`,
          );
      } else
        s.notices.push(
          s.executionBlockTied
            ? "No execution occurs because the leading vote was tied."
            : "No execution occurs today.",
        );
      if (!s.winner) startNight(s, random);
      return {
        state: state(s),
        eventType: s.executedToday ? "execution" : "night_started",
        eventPayload: {
          day: s.day,
          executed: s.executedToday,
        } as unknown as JsonValue,
      };
    }
    fail("UNKNOWN_COMMAND", "That game action is not supported.");
  },
  projectPublicState(secret) {
    return makePublic(
      JSON.parse(JSON.stringify(secret)) as S,
    ) as unknown as JsonValue;
  },
  projectPrivateState(secret, id) {
    return project(JSON.parse(JSON.stringify(secret)) as S, id);
  },
};
