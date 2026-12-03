import { BAD_MOON_RISING_RULESET_ID, scriptOptions } from "./script-options";
import { createClocktowerScript } from "./clocktower-script";
import { baseSetupCounts } from "./base-setup-counts";
import { badMoonRisingRoles } from "./bad-moon-rising-roles";

export { badMoonRisingRoles };

export const badMoonRisingSetupCounts = Object.fromEntries(
  Object.entries(baseSetupCounts).filter(
    ([count]) =>
      Number(count) >= scriptOptions[BAD_MOON_RISING_RULESET_ID].minPlayers,
  ),
);

const script = createClocktowerScript({
  id: BAD_MOON_RISING_RULESET_ID,
  version: "1.0.0",
  ...scriptOptions[BAD_MOON_RISING_RULESET_ID],
  roles: badMoonRisingRoles,
  counts: badMoonRisingSetupCounts,
  nightOrder: {
    first: [
      "lunatic",
      "sailor",
      "courtier",
      "godfather",
      "devils-advocate",
      "pukka",
      "grandmother",
      "chambermaid",
    ],
    other: [
      "sailor",
      "courtier",
      "innkeeper",
      "gambler",
      "devils-advocate",
      "lunatic",
      "exorcist",
      "zombuul",
      "pukka",
      "shabaloth",
      "po",
      "assassin",
      "godfather",
      "gossip",
      "professor",
      "tinker",
      "moonchild",
      "chambermaid",
    ],
  },
});

export const {
  ruleset: badMoonRising,
  isValidLineup: isValidBadMoonRisingLineup,
  generateLineupCandidates: generateBadMoonRisingLineupCandidates,
} = script;
