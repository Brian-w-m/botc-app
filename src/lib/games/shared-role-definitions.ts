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

const sharedRoleDefinitions: Record<string, SharedRoleDefinition> = {
  librarian: {
    id: "librarian",
    name: "Librarian",
    team: "Townsfolk",
    ability:
      "You start knowing that 1 of 2 players is a particular Outsider. (Or that zero are in play.)",
    first: true,
  },
  empath: {
    id: "empath",
    name: "Empath",
    team: "Townsfolk",
    ability:
      "Each night, you learn how many of your 2 alive neighbors are evil.",
    wakesOnFirstNight: true,
    repeat: true,
  },
  "fortune-teller": {
    id: "fortune-teller",
    name: "Fortune Teller",
    team: "Townsfolk",
    ability:
      "Each night, choose 2 players: you learn if either is a Demon. There is a good player that registers as a Demon to you.",
    repeat: true,
    wakesOnFirstNight: true,
  },
  monk: {
    id: "monk",
    name: "Monk",
    team: "Townsfolk",
    ability:
      "Each night*, choose a player (not yourself): they are safe from the Demon tonight.",
    repeat: true,
  },
  slayer: {
    id: "slayer",
    name: "Slayer",
    team: "Townsfolk",
    ability:
      "Once per game, during the day, publicly choose a player: if they are the Demon, they die.",
    once: true,
  },
  soldier: {
    id: "soldier",
    name: "Soldier",
    team: "Townsfolk",
    ability: "You are safe from the Demon.",
  },
  ravenkeeper: {
    id: "ravenkeeper",
    name: "Ravenkeeper",
    team: "Townsfolk",
    ability:
      "If you die at night, you are woken to choose a player: you learn their character.",
    repeat: true,
  },
  mayor: {
    id: "mayor",
    name: "Mayor",
    team: "Townsfolk",
    ability:
      "If only 3 players live & no execution occurs, your team wins. If you die at night, another player might die instead.",
  },
  drunk: {
    id: "drunk",
    name: "Drunk",
    team: "Outsider",
    ability:
      "You do not know you are the Drunk. You think you are a Townsfolk character, but you are not.",
  },
  recluse: {
    id: "recluse",
    name: "Recluse",
    team: "Outsider",
    ability: "You might register as evil & as a Minion or Demon, even if dead.",
  },
  saint: {
    id: "saint",
    name: "Saint",
    team: "Outsider",
    ability: "If you die by execution, your team loses.",
  },
  baron: {
    id: "baron",
    name: "Baron",
    team: "Minion",
    outsiderAdjustment: 2,
    ability: "There are extra Outsiders in play. [+2 Outsiders]",
  },
  poisoner: {
    id: "poisoner",
    name: "Poisoner",
    team: "Minion",
    ability:
      "Each night, choose a player: they are poisoned tonight and tomorrow day.",
    repeat: true,
  },
  spy: {
    id: "spy",
    name: "Spy",
    team: "Minion",
    ability:
      "Each night, you see the Grimoire. You might register as good & as a Townsfolk or Outsider, even if dead.",
    repeat: true,
  },
  imp: {
    id: "imp",
    name: "Imp",
    team: "Demon",
    ability:
      "Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the Imp.",
    repeat: true,
  },
};

export function sharedRoleDefinition(id: string): SharedRoleDefinition {
  return { ...sharedRoleDefinitions[id] };
}
