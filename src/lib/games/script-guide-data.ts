import {
  badMoonRisingRoles,
  badMoonRisingSetupCounts,
} from "./bad-moon-rising";
import { BAD_MOON_RISING_RULESET_ID, getScriptOption } from "./script-options";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "./trouble-brewing";
import {
  madnessBrewingRoles,
  madnessBrewingSetupCounts,
} from "./madness-brewing";
import { MADNESS_BREWING_RULESET_ID } from "./script-options";

export function getScriptGuideData(scriptId?: string | null) {
  const { name } = getScriptOption(scriptId);
  if (scriptId === BAD_MOON_RISING_RULESET_ID) {
    return {
      name,
      roles: badMoonRisingRoles,
      counts: badMoonRisingSetupCounts,
      setupNote:
        "If the Godfather is in play, the setup has one more or one fewer Outsider.",
    };
  }
  if (scriptId === MADNESS_BREWING_RULESET_ID) {
    return {
      name,
      roles: madnessBrewingRoles,
      counts: madnessBrewingSetupCounts,
      setupNote:
        "The Baron adds two Outsiders; Fang Gu adds one Outsider; Vigormortis removes one Outsider.",
    };
  }
  return {
    name,
    roles: troubleBrewingRoles,
    counts: troubleBrewingSetupCounts,
    setupNote: "If the Baron is in play, two Outsiders replace two Townsfolk.",
  };
}
