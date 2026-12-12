import type { GameInitializationOptions } from "@/domain/game/types";
import { createClocktowerScript } from "./clocktower-script";
import { baseSetupCounts } from "./base-setup-counts";
import { madnessBrewingRoles } from "./madness-brewing-roles";
import { scriptOptions, MADNESS_BREWING_RULESET_ID } from "./script-options";
import type { ClocktowerPlayer, ClocktowerState } from "./clocktower-state";
import { madnessBrewingLunaticHooks } from "./roles/madness-brewing-lunatic";

export { madnessBrewingRoles };
export type MadnessBrewingRole = (typeof madnessBrewingRoles)[number];

export const madnessBrewingSetupCounts = Object.fromEntries(
  Object.entries(baseSetupCounts).filter(([count]) => Number(count) >= 5),
) as Record<number, [number, number, number, number]>;

const roleMap = Object.fromEntries(
  madnessBrewingRoles.map((role) => [role.id, role]),
);
const pick = <T>(values: readonly T[], random: () => number) =>
  values[Math.floor(random() * values.length)];

export function canonicalMadnessBrewingLineup(lineup: string[]) {
  return [...lineup].sort().join(",");
}

const specialLineupRules = (_playerCount: number, lineup: readonly string[]) =>
  !(lineup.includes("baron") && lineup.includes("fang-gu"));

function initializePlayer(
  player: ClocktowerPlayer,
  state: ClocktowerState,
  random: () => number,
  options?: GameInitializationOptions,
) {
  if (player.realRole === "lunatic") {
    const demons = state.players.filter(({ team }) => team === "Demon");
    const selected = demons.find(
      ({ realRole }) => realRole === options?.lunaticBelievedDemon,
    );
    player.role = (selected ?? pick(demons, random))?.realRole ?? "imp";
  } else if (player.realRole === "marionette") {
    const playedRoles = new Set(
      state.players.map(({ realRole, role }) =>
        realRole === "drunk" ? role : realRole,
      ),
    );
    const drunkRole = state.players.find(
      ({ realRole }) => realRole === "drunk",
    )?.role;
    const goodRoles = madnessBrewingRoles
      .filter(({ team }) => team === "Townsfolk" || team === "Outsider")
      .map(({ id }) => id)
      .filter((id) => !playedRoles.has(id) && id !== drunkRole);
    player.role = goodRoles.includes(options?.marionetteBelievedRole ?? "")
      ? options!.marionetteBelievedRole!
      : pick(goodRoles, random);
  }
}

function placeMarionetteBesideDemon(
  state: ClocktowerState,
  random: () => number,
) {
  const marionette = state.players.find(
    ({ realRole }) => realRole === "marionette",
  );
  const demon = state.players.find(({ team }) => team === "Demon");
  if (!marionette || !demon || state.order.length < 3) return;
  const order = state.order.filter(
    (id) => id !== marionette.id && id !== demon.id,
  );
  const insertion = Math.floor(random() * (order.length + 1));
  order.splice(insertion, 0, demon.id);
  order.splice(
    order.indexOf(demon.id) + (random() < 0.5 ? 0 : 1),
    0,
    marionette.id,
  );
  state.order = order;
}

const script = createClocktowerScript({
  id: MADNESS_BREWING_RULESET_ID,
  version: "1.0.0",
  ...scriptOptions[MADNESS_BREWING_RULESET_ID],
  roles: madnessBrewingRoles,
  counts: madnessBrewingSetupCounts,
  hiddenMinionRoles: ["marionette"],
  roleHooks: { lunatic: madnessBrewingLunaticHooks },
  lineupIsValid: specialLineupRules,
  initializePlayer,
  afterSetup: placeMarionetteBesideDemon,
  apparentRole(state, player) {
    return player.realRole === "cannibal" && state.cannibalRole
      ? state.cannibalRole
      : player.realRole === "drunk" || player.realRole === "marionette"
        ? player.role
        : player.realRole;
  },
  hasMayorAbility(state, player) {
    return (
      player.realRole === "mayor" ||
      (player.realRole === "cannibal" && state.cannibalRole === "mayor")
    );
  },
  nightOrder: {
    first: ["poisoner", "spy", "marionette", "noble", "librarian"],
    other: [
      "poisoner",
      "monk",
      "spy",
      "marionette",
      "lunatic",
      "fang-gu",
      "imp",
      "vigormortis",
      "empath",
      "fortune-teller",
      "oracle",
      "seamstress",
      "noble",
      "librarian",
      "ravenkeeper",
    ],
  },
});

export const {
  ruleset: madnessBrewing,
  isValidLineup: isValidMadnessBrewingLineup,
  generateLineupCandidates: generateMadnessBrewingLineupCandidates,
} = script;

export function extractRecentMadnessBrewingLineups(
  games: Array<{ publicState?: unknown; secretState?: unknown }>,
) {
  const roleIdByName = new Map(
    madnessBrewingRoles.map(({ name, id }) => [name, id]),
  );
  const lineups = games.flatMap((game) => {
    const secret = game.secretState as
      { players?: Array<{ realRole?: unknown }> } | undefined;
    const realRoles = secret?.players?.map(({ realRole }) => realRole);
    if (
      realRoles?.length &&
      realRoles.every(
        (id): id is string =>
          typeof id === "string" && roleMap[id] !== undefined,
      )
    )
      return isValidMadnessBrewingLineup(realRoles.length, realRoles)
        ? [realRoles]
        : [];
    const publicState = game.publicState as
      { revealedRoles?: Array<{ roleName?: unknown }> } | undefined;
    const revealed = publicState?.revealedRoles?.map(({ roleName }) =>
      typeof roleName === "string" ? roleIdByName.get(roleName) : undefined,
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
