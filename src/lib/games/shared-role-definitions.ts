export type SharedScriptId = "trouble-brewing" | "madness-brewing";
export type SharedRoleDefinition = {
  id: string;
  name: string;
  team: "Townsfolk" | "Outsider" | "Minion" | "Demon";
  ability: string;
  first?: boolean;
  wakesOnFirstNight?: boolean;
  repeat?: boolean;
  once?: boolean;
  outsiderAdjustment?: number;
};

const sharedRoleDefinitions: Record<
  string,
  Omit<SharedRoleDefinition, "ability"> & {
    troubleBrewing: string;
    madnessBrewing?: string;
  }
> = {
  librarian: {
    id: "librarian",
    name: "Librarian",
    team: "Townsfolk",
    troubleBrewing:
      "At the start, learn two players; one is a named Outsider (or learn that none are in play).",
    madnessBrewing:
      "You start knowing that 1 of 2 players is a particular Outsider. (Or that zero are in play.)",
    first: true,
  },
  empath: {
    id: "empath",
    name: "Empath",
    team: "Townsfolk",
    troubleBrewing: "Each night, learn how many alive neighbors are evil.",
    madnessBrewing:
      "Each night, you learn how many of your 2 alive neighbors are evil.",
    wakesOnFirstNight: true,
    repeat: true,
  },
  "fortune-teller": {
    id: "fortune-teller",
    name: "Fortune Teller",
    team: "Townsfolk",
    troubleBrewing:
      "Each night, choose two players; learn whether either is the Demon or your red herring.",
    madnessBrewing:
      "Each night, choose 2 players: you learn if either is a Demon. One good player (the Red Herring) registers as a Demon to you.",
    repeat: true,
    wakesOnFirstNight: true,
  },
  monk: {
    id: "monk",
    name: "Monk",
    team: "Townsfolk",
    troubleBrewing:
      "Each night after the first, protect a player from the Demon.",
    madnessBrewing:
      "Each night*, choose a player (not yourself): they are safe from the Demon tonight.",
    repeat: true,
  },
  slayer: {
    id: "slayer",
    name: "Slayer",
    team: "Townsfolk",
    troubleBrewing:
      "Once per game during the day, publicly choose a player; the Demon dies if chosen.",
    madnessBrewing:
      "Once per game, during the day, publicly choose a player: if they are the Demon, they die.",
    once: true,
  },
  soldier: {
    id: "soldier",
    name: "Soldier",
    team: "Townsfolk",
    troubleBrewing: "The Demon cannot kill you at night.",
    madnessBrewing: "You are safe from the Demon.",
  },
  ravenkeeper: {
    id: "ravenkeeper",
    name: "Ravenkeeper",
    team: "Townsfolk",
    troubleBrewing:
      "If killed at night, choose a player and learn their character.",
    madnessBrewing:
      "If you die at night, you are woken to choose a player: you learn their character.",
    repeat: true,
  },
  mayor: {
    id: "mayor",
    name: "Mayor",
    team: "Townsfolk",
    troubleBrewing:
      "If only three live and no execution occurs, good may win; a Demon attack may redirect.",
    madnessBrewing:
      "If only 3 players live & no execution occurs, your team wins. If you die at night, another player might die instead.",
  },
  drunk: {
    id: "drunk",
    name: "Drunk",
    team: "Outsider",
    troubleBrewing:
      "You believe you are a Townsfolk character, but your ability does not work.",
    madnessBrewing:
      "You do not know you are the Drunk. You think you are a Townsfolk character, but you are not.",
  },
  recluse: {
    id: "recluse",
    name: "Recluse",
    team: "Outsider",
    troubleBrewing:
      "The game may treat you as evil or as a Minion or Demon for detection.",
    madnessBrewing:
      "You might register as evil & as a Minion or Demon, even if dead.",
  },
  saint: {
    id: "saint",
    name: "Saint",
    team: "Outsider",
    troubleBrewing: "If executed, evil wins.",
    madnessBrewing: "If you die by execution, your team loses.",
  },
  baron: {
    id: "baron",
    name: "Baron",
    team: "Minion",
    outsiderAdjustment: 2,
    troubleBrewing: "Two additional Outsiders replace two Townsfolk in setup.",
    madnessBrewing: "There are extra Outsiders in play. [+2 Outsiders]",
  },
  poisoner: {
    id: "poisoner",
    name: "Poisoner",
    team: "Minion",
    troubleBrewing:
      "Each night choose a player; their ability fails until tomorrow night.",
    madnessBrewing:
      "Each night, choose a player: they are poisoned tonight and tomorrow day.",
    repeat: true,
  },
  spy: {
    id: "spy",
    name: "Spy",
    team: "Minion",
    troubleBrewing:
      "Each night see the full Grimoire; the game may treat you as good or as a Townsfolk/Outsider.",
    madnessBrewing:
      "Each night, you see the Grimoire. You might register as good & as a Townsfolk or Outsider, even if dead.",
    repeat: true,
  },
  imp: {
    id: "imp",
    name: "Imp",
    team: "Demon",
    troubleBrewing:
      "Each night choose a player to kill. You may choose yourself to pass the Demon role to a Minion.",
    madnessBrewing:
      "Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the Imp.",
    repeat: true,
  },
};

export function sharedRoleDefinition(
  id: keyof typeof sharedRoleDefinitions,
  script: SharedScriptId,
): SharedRoleDefinition {
  const { troubleBrewing, madnessBrewing, ...definition } =
    sharedRoleDefinitions[id];
  return {
    ...definition,
    ability:
      script === "madness-brewing"
        ? (madnessBrewing ?? troubleBrewing)
        : troubleBrewing,
  };
}
