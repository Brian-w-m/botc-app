import { baseSetupCounts } from "./base-setup-counts";
import { scriptOptions, TROUBLE_BREWING_RULESET_ID } from "./script-options";
import { createClocktowerScript } from "./clocktower-script";
import { troubleBrewingRoles } from "./trouble-brewing-roles";
import { lunaticHooks } from "./roles/lunatic";

export type { RoleDefinition as TroubleBrewingRole } from "./role-definition";
export { troubleBrewingRoles };

export const troubleBrewingSetupCounts = baseSetupCounts;

const script = createClocktowerScript({
  id: TROUBLE_BREWING_RULESET_ID,
  version: "1.0.0",
  ...scriptOptions[TROUBLE_BREWING_RULESET_ID],
  roles: troubleBrewingRoles,
  counts: troubleBrewingSetupCounts,
  roleHooks: {
    lunatic: {
      ...lunaticHooks,
      actsAs({ s }, queuedRole) {
        return queuedRole === "lunatic" && !s.firstNight;
      },
    },
  },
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
      "lunatic",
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
