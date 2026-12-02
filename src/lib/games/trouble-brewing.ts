import { createClocktowerScript } from "./clocktower-script";
import { troubleBrewingRoles } from "./trouble-brewing-roles";

export type { RoleDefinition as TroubleBrewingRole } from "./role-definition";
export { troubleBrewingRoles };

export const troubleBrewingSetupCounts: Record<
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

const script = createClocktowerScript({
  id: "trouble-brewing",
  version: "1.0.0",
  name: "Trouble Brewing",
  minPlayers: 5,
  maxPlayers: 15,
  roles: troubleBrewingRoles,
  counts: troubleBrewingSetupCounts,
  nightOrder: {
    first: [
      "poisoner",
      "spy",
      "washerwoman",
      "librarian",
      "investigator",
      "chef",
      "new-imp-info",
      "empath",
      "fortune-teller",
      "butler",
    ],
    other: [
      "poisoner",
      "monk",
      "spy",
      "new-imp-info",
      "imp",
      "empath",
      "fortune-teller",
      "undertaker",
      "butler",
    ],
  },
  suggestedLineups: {
    8: [
      [
        "chef",
        "empath",
        "fortune-teller",
        "undertaker",
        "virgin",
        "drunk",
        "scarlet-woman",
        "imp",
      ],
      [
        "empath",
        "fortune-teller",
        "ravenkeeper",
        "slayer",
        "mayor",
        "saint",
        "poisoner",
        "imp",
      ],
      [
        "washerwoman",
        "fortune-teller",
        "undertaker",
        "slayer",
        "virgin",
        "recluse",
        "spy",
        "imp",
      ],
    ],
  },
});

export const {
  ruleset: troubleBrewing,
  canonicalLineup: canonicalTroubleBrewingLineup,
  isValidLineup: isValidTroubleBrewingLineup,
  generateLineupCandidates: generateTroubleBrewingLineupCandidates,
} = script;
