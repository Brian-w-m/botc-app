import type { RoleDefinition } from "../role-definition";

export const fangGu: RoleDefinition = {
  id: "fang-gu",
  name: "Fang Gu",
  team: "Demon",
  outsiderAdjustment: 1,
  ability:
    "Each night, choose a player: they die. The 1st Outsider this kills becomes an evil Fang Gu & you die instead. [+1 Outsider]",
  repeat: true,
};
