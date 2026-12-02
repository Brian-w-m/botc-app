import type { RoleDefinition } from "./role-definition";

export const troubleBrewingRoles: RoleDefinition[] = [
  {
    id: "washerwoman",
    name: "Washerwoman",
    team: "Townsfolk",
    ability: "At the start, learn two players; one is a named Townsfolk.",
    first: true,
  },
  {
    id: "librarian",
    name: "Librarian",
    team: "Townsfolk",
    ability:
      "At the start, learn two players; one is a named Outsider (or learn that none are in play).",
    first: true,
  },
  {
    id: "investigator",
    name: "Investigator",
    team: "Townsfolk",
    ability: "At the start, learn two players; one is a named Minion.",
    first: true,
  },
  {
    id: "chef",
    name: "Chef",
    team: "Townsfolk",
    ability:
      "At the start, learn how many neighboring pairs of evil players there are.",
    first: true,
  },
  {
    id: "empath",
    name: "Empath",
    team: "Townsfolk",
    ability: "Each night, learn how many alive neighbors are evil.",
    repeat: true,
  },
  {
    id: "fortune-teller",
    name: "Fortune Teller",
    team: "Townsfolk",
    ability:
      "Each night, choose two players; learn whether either is the Demon or your red herring.",
    repeat: true,
  },
  {
    id: "undertaker",
    name: "Undertaker",
    team: "Townsfolk",
    ability: "After an execution, learn that player's character that night.",
    repeat: true,
  },
  {
    id: "monk",
    name: "Monk",
    team: "Townsfolk",
    ability: "Each night after the first, protect a player from the Demon.",
    repeat: true,
  },
  {
    id: "ravenkeeper",
    name: "Ravenkeeper",
    team: "Townsfolk",
    ability: "If killed at night, choose a player and learn their character.",
    repeat: true,
  },
  {
    id: "virgin",
    name: "Virgin",
    team: "Townsfolk",
    ability: "The first Townsfolk to nominate you is executed immediately.",
    once: true,
  },
  {
    id: "slayer",
    name: "Slayer",
    team: "Townsfolk",
    ability:
      "Once per game during the day, publicly choose a player; the Demon dies if chosen.",
    once: true,
  },
  {
    id: "soldier",
    name: "Soldier",
    team: "Townsfolk",
    ability: "The Demon cannot kill you at night.",
  },
  {
    id: "mayor",
    name: "Mayor",
    team: "Townsfolk",
    ability:
      "If only three live and no execution occurs, good may win; a Demon attack may redirect.",
  },
  {
    id: "butler",
    name: "Butler",
    team: "Outsider",
    ability: "Each night choose a player; you may vote only when they vote.",
    repeat: true,
  },
  {
    id: "drunk",
    name: "Drunk",
    team: "Outsider",
    ability:
      "You believe you are a Townsfolk character, but your ability does not work.",
  },
  {
    id: "recluse",
    name: "Recluse",
    team: "Outsider",
    ability:
      "The game may treat you as evil or as a Minion or Demon for detection.",
  },
  {
    id: "saint",
    name: "Saint",
    team: "Outsider",
    ability: "If executed, evil wins.",
  },
  {
    id: "poisoner",
    name: "Poisoner",
    team: "Minion",
    ability:
      "Each night choose a player; their ability fails until tomorrow night.",
    repeat: true,
  },
  {
    id: "spy",
    name: "Spy",
    team: "Minion",
    ability:
      "Each night see the full Grimoire; the game may treat you as good or as a Townsfolk/Outsider.",
  },
  {
    id: "baron",
    outsiderAdjustment: 2,
    name: "Baron",
    team: "Minion",
    ability: "Two additional Outsiders replace two Townsfolk in setup.",
  },
  {
    id: "scarlet-woman",
    name: "Scarlet Woman",
    team: "Minion",
    ability: "If the Demon dies with at least five alive, become the Demon.",
  },
  {
    id: "imp",
    name: "Imp",
    team: "Demon",
    ability:
      "Each night choose a player to kill. You may choose yourself to pass the Demon role to a Minion.",
    repeat: true,
  },
];
