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
  | "godfather";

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

export type RoleHooks = {
  shouldWake?: (turn: RoleTurn) => boolean;
  beforeDusk?: (context: RoleContext) => void;
  beforeNightChoice?: (context: RoleContext) => void;
  openingNight?: (context: RoleContext) => void;
  automaticNight?: (context: RoleContext) => void;
  nightChoice?: {
    label: string;
    allowSelf: boolean;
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
