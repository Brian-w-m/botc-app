export const TROUBLE_BREWING_RULESET_ID = "trouble-brewing";
export const BAD_MOON_RISING_RULESET_ID = "bad-moon-rising";
export const MADNESS_BREWING_RULESET_ID = "madness-brewing";

export const scriptOptions = {
  [TROUBLE_BREWING_RULESET_ID]: {
    name: "Trouble Brewing",
    minPlayers: 5,
    maxPlayers: 15,
  },
  [BAD_MOON_RISING_RULESET_ID]: {
    name: "Bad Moon Rising",
    minPlayers: 7,
    maxPlayers: 15,
  },
  [MADNESS_BREWING_RULESET_ID]: {
    name: "Madness Brewing",
    minPlayers: 5,
    maxPlayers: 15,
  },
} as const;

export function getScriptOption(id?: string | null) {
  return id && Object.hasOwn(scriptOptions, id)
    ? scriptOptions[id as keyof typeof scriptOptions]
    : scriptOptions[TROUBLE_BREWING_RULESET_ID];
}
