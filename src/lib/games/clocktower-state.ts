import type { Team } from "./role-definition";

export type ClocktowerPlayer = {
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
  drunkThroughDay?: number;
  poisonedBy?: string;
  onceUsed: boolean;
  ghostVote: boolean;
  info: string[];
  redHerring: boolean;
  grandchildId?: string;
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
  nominationStage: "accusation" | "defense" | "countdown" | "voting" | null;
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
};

export function abilityWorks(player: ClocktowerPlayer) {
  return (
    player.realRole !== "drunk" &&
    !player.poisoned &&
    player.drunkThroughDay === undefined
  );
}

export function makeDrunkThroughNextDay(
  state: ClocktowerState,
  player: ClocktowerPlayer,
) {
  player.drunkThroughDay = Math.max(player.drunkThroughDay ?? 0, state.day + 1);
}
