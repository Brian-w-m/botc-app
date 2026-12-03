import type { RoleDefinition } from "../role-definition";

export const slayer: RoleDefinition = {
  id: "slayer",
  name: "Slayer",
  team: "Townsfolk",
  ability:
    "Once per game during the day, publicly choose a player; the Demon dies if chosen.",
  once: true,
};
