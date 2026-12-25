import type { RoleDefinition } from "../role-definition";

export const mayor: RoleDefinition = {
  id: "mayor",
  name: "Mayor",
  team: "Townsfolk",
  ability:
    "If only 3 players live & no execution occurs, your team wins. If you die at night, another player might die instead.",
};
