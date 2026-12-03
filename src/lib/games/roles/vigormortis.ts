import type { RoleDefinition } from "../role-definition";

export const vigormortis: RoleDefinition = {
  id: "vigormortis",
  name: "Vigormortis",
  team: "Demon",
  outsiderAdjustment: -1,
  ability:
    "Each night, choose a player: they die. Minions you kill keep their ability & poison 1 Townsfolk neighbor. [-1 Outsider]",
  repeat: true,
};
