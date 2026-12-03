import {
  badMoonRisingRoles,
  badMoonRisingSetupCounts,
} from "./bad-moon-rising";
import { BAD_MOON_RISING_RULESET_ID, getScriptOption } from "./script-options";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "./trouble-brewing";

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
  return {
    name,
    roles: troubleBrewingRoles,
    counts: troubleBrewingSetupCounts,
    setupNote: "If the Baron is in play, two Outsiders replace two Townsfolk.",
  };
}
