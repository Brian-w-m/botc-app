import type { Avatar } from "@/domain/game/avatar";
import type { Team } from "./role-definition";

export type ClocktowerPlayer = {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  avatar?: Avatar | null;
  alive: boolean;
  registersDead?: boolean;
  role: string;
  realRole: string;
  abilityRole?: string;
  team: Team;
  alignment?: "Good" | "Evil";
  goonTriggeredTonight?: boolean;
  drunkAs?: string;
  poisoned: boolean;
  pukkaPoisoned?: boolean;
  pukkaVictimId?: string;
  drunkThroughDay?: number;
  poisonedBy?: string;
  onceUsed: boolean;
  ghostVote: boolean;
  info: string[];
  redHerring: boolean;
  grandchildId?: string;
  moonchildPending?: boolean;
  moonchildVictimId?: string;
  publicClaimDays?: Record<string, number>;
  gossipWasTrue?: boolean;
  poCharged?: boolean;
  poPendingTargets?: string[];
};
export type ClocktowerNightTask = { playerId: string; kind: string };
export type ClocktowerState = {
  players: ClocktowerPlayer[];
  order: string[];
  day: number;
  phase: "night" | "day" | "finished";
  dayStage: "discussion" | "nominations" | null;
  /** Legacy stages are normalized when loading games saved by older versions. */
  nominationStage:
    | "accusation-defense"
    | "vote-countdown"
    | "accusation"
    | "defense"
    | "countdown"
    | "voting"
    | null;
  nominationEndsAt: number | null;
  discussionEndsAt: number | null;
  voteTurnEndsAt: number | null;
  firstNight: boolean;
  queue: ClocktowerNightTask[];
  current: ClocktowerNightTask | null;
  attackResolved: boolean;
  nightDeaths: string[];
  nightRevivalIds?: string[];
  nightPublicAliveIds?: string[];
  newDemonIds: string[];
  nightPicks: Record<string, string[]>;
  previousNightPicks?: Record<string, string[]>;
  wokeTonight?: string[];
  blockedNightWakeIds?: string[];
  priorExecution: string | null;
  executedToday: boolean;
  outsiderDiedToday?: boolean;
  dayDeathOccurred?: boolean;
  duskChoiceDeadline?: number;
  duskRoleNotices?: string[];
  mastermindFinalDay?: number;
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
  endReason?: string | null;
  demonBluffs: string[];
  aiEnabled: boolean;
  fangGuJumped?: boolean;
  vigormortisVictims?: string[];
  vigormortisPoisonTargets?: string[];
  cannibalRole?: string | null;
  cannibalPoisoned?: boolean;
  cannibalFirstInfoUsed?: boolean;
};

export function isAbilityImpaired(
  player: Pick<
    ClocktowerPlayer,
    "realRole" | "poisoned" | "pukkaPoisoned" | "drunkThroughDay"
  >,
) {
  return (
    player.realRole === "drunk" ||
    player.realRole === "marionette" ||
    player.realRole === "lunatic" ||
    player.poisoned ||
    player.pukkaPoisoned === true ||
    player.drunkThroughDay !== undefined
  );
}

export function abilityWorks(player: ClocktowerPlayer) {
  return !isAbilityImpaired(player);
}

export function makeDrunkThroughNextDay(
  state: ClocktowerState,
  player: ClocktowerPlayer,
) {
  player.drunkThroughDay = Math.max(player.drunkThroughDay ?? 0, state.day + 1);
}

export function alignmentOf(player: ClocktowerPlayer): "Good" | "Evil" {
  return (
    player.alignment ??
    (player.team === "Townsfolk" || player.team === "Outsider"
      ? "Good"
      : "Evil")
  );
}

export function maxAdjacentEvilPairs(evilCount: number, playerCount: number) {
  return evilCount === playerCount ? evilCount : Math.max(0, evilCount - 1);
}

export function maxFalseOracleCount(deadCount: number, evilCount: number) {
  return Math.min(deadCount, Math.max(0, evilCount - 1));
}

export function refreshPukkaPoison(state: ClocktowerState) {
  for (const player of state.players) delete player.pukkaPoisoned;
  for (const source of state.players) {
    if (source.realRole !== "pukka" || !source.alive || !abilityWorks(source))
      continue;
    const target = state.players.find(({ id }) => id === source.pukkaVictimId);
    if (target) target.pukkaPoisoned = true;
  }
}

export function registersAlive(
  player: Pick<ClocktowerPlayer, "alive" | "registersDead">,
) {
  return player.alive && !player.registersDead;
}
