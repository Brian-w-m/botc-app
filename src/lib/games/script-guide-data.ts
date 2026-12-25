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
        "The Godfather adds or removes one Outsider, and the number of Townsfolk changes to match.",
    };
  }
  if (scriptId === MADNESS_BREWING_RULESET_ID) {
    return {
      name,
      roles: madnessBrewingRoles,
      counts: madnessBrewingSetupCounts,
      setupNote:
        "The Baron adds two Outsiders, the Fang Gu adds one and the Vigormortis removes one. The number of Townsfolk changes to match.",
    };
  }
  return {
    name,
    roles: troubleBrewingRoles,
    counts: troubleBrewingSetupCounts,
    setupNote: "If the Baron is in play, two Outsiders replace two Townsfolk.",
  };
}
