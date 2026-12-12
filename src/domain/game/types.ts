export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type GamePhase = "setup" | "night" | "day" | "finished";

export interface GameParticipant {
  id: string;
  displayName: string;
  isHost: boolean;
  isBot?: boolean;
}

export interface PublicGameView {
  headline: string;
  aiEnabled: boolean;
  dayStage?: "discussion" | "nominations" | null;
  nominationStage?: "accusation-defense" | "vote-countdown" | "voting" | null;
  nominationEndsAt?: number | null;
  highlightedPlayerId?: string | null;
  discussionEndsAt?: number | null;
  players: Array<{
    id: string;
    displayName: string;
    alive: boolean;
    hasGhostVote: boolean;
  }>;
  currentNomination: {
    nomineeId: string;
    nomineeName: string;
    nominatorName?: string;
    votesFor: number;
    voteOrderPlayerIds?: string[];
    votesLocked?: number;
    eligibleSeats?: number;
    seatsPassed?: number;
    ballots: Array<{ playerId: string; displayName: string; vote: boolean }>;
  } | null;
  currentVoter?: { playerId: string; displayName: string } | null;
  voteTurnEndsAt?: number | null;
  executionBlock?: {
    nomineeId: string;
    nomineeName: string;
    votes: number;
  } | null;
  executionBlockTied?: boolean;
  livingPlayerCount?: number;
  votesRequiredForBlock?: number;
  votesRequiredToLead?: number;
  endReason?: string;
  notices: string[];
  revealedRoles?: Array<{
    playerId: string;
    displayName: string;
    roleName: string;
    team: string;
    alive: boolean;
    believedAs?: string;
  }>;
}

export interface PlayerPrivateView {
  role: { id: string; name: string; team: string; ability: string };
  information: string[];
  prompt: string | null;
  actions: Array<{
    id: string;
    label: string;
    command: GameCommand;
    characterName?: string;
  }>;
}

/** This object is server-owned. `secretState` must never be returned to a client. */
export interface AuthoritativeGameState {
  phase: GamePhase;
  dayNumber: number;
  publicState: JsonValue;
  secretState: JsonValue;
}

export interface GameCommand {
  type: string;
  [key: string]: JsonValue;
}

export interface GameTransition {
  state: AuthoritativeGameState;
  eventType: string;
  eventPayload: JsonValue;
}

export interface GameInitializationOptions {
  /** Preserve the host-arranged player seats when initializing a room game. */
  seatingOrder?: string[];
  roleLineup?: string[];
  developmentRoleOverride?: { playerId: string; roleId: string };
  aiEnabled?: boolean;
  drunkBelievedRole?: string;
  lunaticBelievedDemon?: string;
  marionetteBelievedRole?: string;
  redHerringPlayerId?: string;
  demonBluffs?: string[];
  storytellerDecisions?: StorytellerDecisionOverrides;
}

export interface StorytellerDecisionOverrides {
  aiFailed?: boolean;
  pacifistSavesExecution?: boolean;
  gossipVictimId?: string;
  tinkerDies?: "day" | "night" | "never";
  mayorRedirectTargetId?: string;
  fortuneTellerResult?: boolean;
  ravenkeeperRevealRole?: string;
  slayerRecluseAsDemon?: boolean;
  spyVirginRegistersTownsfolk?: boolean;
  playerInformation?: Record<
    string,
    {
      count?: number;
      firstTargetPlayerId?: string;
      secondTargetPlayerId?: string;
      roleId?: string;
      spyRegistersGood?: boolean;
    }
  >;
}

export class GameCommandError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "GameCommandError";
  }
}

/**
 * A ruleset implementation runs on the server. The client supplies commands,
 * never initialized state, role assignments, or resolution outcomes.
 */
export interface GameRuleset {
  id: string;
  name?: string;
  version: string;
  minPlayers: number;
  maxPlayers: number;
  createInitialState(
    participants: GameParticipant[],
    random: () => number,
    options?: GameInitializationOptions,
  ): AuthoritativeGameState;
  applyCommand(
    state: AuthoritativeGameState,
    actor: GameParticipant,
    command: GameCommand,
    random: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ): GameTransition;
  projectPublicState(secretState: JsonValue): JsonValue;
  projectPrivateState(
    secretState: JsonValue,
    playerId: string,
  ): PlayerPrivateView | null;
  generateLineupCandidates?(
    playerCount: number,
    random: () => number,
    desiredCount?: number,
  ): string[][];
}
