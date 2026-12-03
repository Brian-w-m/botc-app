import type { RoleDefinition } from "../role-definition";

export const cannibal: RoleDefinition = {
  id: "cannibal",
  name: "Cannibal",
  team: "Townsfolk",
  ability:
    "You have the ability of the recently killed executee. If they are evil, you are poisoned until a good player dies by execution.",
  repeat: true,
};
