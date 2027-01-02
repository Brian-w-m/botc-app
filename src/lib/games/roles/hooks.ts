import type { StorytellerDecisionOverrides } from "@/domain/game/types";
import type { ClocktowerPlayer, ClocktowerState } from "../clocktower-state";
import type { RoleDefinition, Team } from "../role-definition";

export type DeathCause =
  | "demon"
  | "execution"
  | "slayer"
  | "assassin"
  | "grandmother"
  | "gambler"
  | "tinker"
  | "godfather"
  | "moonchild"
  | "gossip";

type Random = () => number;

export type RoleServices = {
  roles: readonly RoleDefinition[];
  roleMap: Readonly<Record<string, RoleDefinition>>;
  byTeam: (team: Team) => string[];
  pick: <T>(values: readonly T[], random: Random) => T;
  alive: (state: ClocktowerState) => ClocktowerPlayer[];
  neighbors: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
  ) => [ClocktowerPlayer, ClocktowerPlayer];
  abilityWorks: (player: ClocktowerPlayer) => boolean;
  effectiveRole: (player: ClocktowerPlayer) => string;
  registersEvil: (
    player: ClocktowerPlayer,
    random: Random,
    decision?: boolean,
  ) => boolean;
  evilRegistrationChoices: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    kind: "chef" | "empath",
    desiredCount: number,
    spyRegistersGood?: boolean,
  ) => Record<string, boolean> | undefined;
  makeInfo: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    kind: string,
    random: Random,
    decision?: NonNullable<
      StorytellerDecisionOverrides["playerInformation"]
    >[string],
  ) => string;
  chooseNightTarget: (
    state: ClocktowerState,
    actor: ClocktowerPlayer,
    target: ClocktowerPlayer,
  ) => void;
  protectedFromDemon: (
    state: ClocktowerState,
    target: ClocktowerPlayer,
  ) => boolean;
  isProtectedFromDeath: (
    state: ClocktowerState,
    target: ClocktowerPlayer,
    cause: DeathCause,
    random: Random,
    decisions?: StorytellerDecisionOverrides,
  ) => boolean;
  revive: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    afterRole: string,
    random: Random,
    decisions?: StorytellerDecisionOverrides,
  ) => void;
  kill: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    cause: DeathCause,
    random: Random,
    decisions?: StorytellerDecisionOverrides,
  ) => void;
};

type RoleTurn = {
  s: ClocktowerState;
  p: ClocktowerPlayer;
};

type RoleContext = RoleTurn & {
  random: Random;
  storytellerDecisions?: StorytellerDecisionOverrides;
  services: RoleServices;
};

export type NightChoice = {
  label: string;
  allowSelf: boolean;
  handlesTargetEffects?: boolean;
  passLabel?: string;
  canPass?: (turn: RoleTurn) => boolean;
  onPass?: (context: RoleContext) => void;
  targetCount?: 2;
  characterChoice?: (
    context: RoleContext & {
      character: RoleDefinition;
      target?: ClocktowerPlayer;
    },
  ) => void;
  characterOnly?: boolean;
  canTarget?: (turn: RoleTurn & { target: ClocktowerPlayer }) => boolean;
  resolve?: (
    context: RoleContext & {
      targets: [ClocktowerPlayer, ...ClocktowerPlayer[]];
    },
  ) => void;
};

export type RoleHooks = {
  actsWhileDead?: boolean;
  onDeath?: (context: RoleContext & { cause: DeathCause }) => void;
  publicClaim?: {
    options: (
      roles: readonly RoleDefinition[],
    ) => { id: string; label: string }[];
    resolve: (
      context: RoleContext & { target: ClocktowerPlayer; statement: string },
    ) => void;
  };
  dayChoice?: {
    label: string;
    pending: (turn: RoleTurn) => boolean;
    resolve: (context: RoleContext & { target?: ClocktowerPlayer }) => void;
  };
  onChosenAtNight?: (
    turn: RoleTurn & { actor: ClocktowerPlayer; services: RoleServices },
  ) => void;
  onGameStart?: (context: RoleContext) => void;
  actsAs?: (turn: RoleTurn, queuedRole: string) => boolean;
  shouldWake?: (turn: RoleTurn) => boolean;
  beforeDusk?: (context: RoleContext) => void;
  onNightWakeBlocked?: (context: RoleContext) => void;
  beforeNightChoice?: (context: RoleContext) => void;
  openingNight?: (context: RoleContext) => void;
  automaticNight?: (context: RoleContext) => void;
  nightChoice?: NightChoice;
  nightChoiceFor?: (turn: RoleTurn) => NightChoice | undefined;
  afterDeath?: (
    context: RoleContext & { target: ClocktowerPlayer; cause: DeathCause },
  ) => void;
  executesNominator?: (
    context: RoleContext & { nominator: ClocktowerPlayer },
  ) => boolean;
  protectsFromDeath?: (
    context: RoleContext & {
      target: ClocktowerPlayer;
      cause: DeathCause;
    },
  ) => boolean;
  survivesDeath?: (
    turn: RoleTurn & { cause: DeathCause; services: RoleServices },
  ) => boolean;
  protectsFromDemon?: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    target: ClocktowerPlayer,
  ) => boolean;
};
