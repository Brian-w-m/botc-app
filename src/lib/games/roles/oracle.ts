import type { RoleDefinition } from "../role-definition";

export const oracle: RoleDefinition = {
  id: "oracle",
  name: "Oracle",
  team: "Townsfolk",
  ability: "Each night, you learn how many dead players are evil.",
  repeat: true,
};
