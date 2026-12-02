import type { StorytellerDecisionOverrides } from "@/domain/game/types";
import type { ClocktowerPlayer, ClocktowerState } from "../clocktower-state";
import type { RoleDefinition, Team } from "../role-definition";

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
  kill: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    cause: "demon" | "execution" | "slayer",
    random: Random,
    decisions?: StorytellerDecisionOverrides,
  ) => void;
};

type RoleContext = {
  s: ClocktowerState;
  p: ClocktowerPlayer;
  random: Random;
  storytellerDecisions?: StorytellerDecisionOverrides;
  services: RoleServices;
};

export type RoleHooks = {
  automaticNight?: (context: RoleContext) => void;
  nightChoice?: {
    label: string;
    allowSelf: boolean;
    targetCount?: 2;
    resolve?: (
      context: RoleContext & {
        targets: [ClocktowerPlayer, ...ClocktowerPlayer[]];
      },
    ) => void;
  };
  executesNominator?: (
    context: RoleContext & { nominator: ClocktowerPlayer },
  ) => boolean;
  protectsFromDemon?: (
    state: ClocktowerState,
    player: ClocktowerPlayer,
    target: ClocktowerPlayer,
  ) => boolean;
};
