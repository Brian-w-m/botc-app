import type { RoleDefinition } from "../role-definition";

export const seamstress: RoleDefinition = {
  id: "seamstress",
  name: "Seamstress",
  team: "Townsfolk",
  ability:
    "Once per game, at night, choose 2 players (not yourself): you learn if they are the same alignment.",
  once: true,
};
