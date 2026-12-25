import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const butler: RoleDefinition = {
  id: "butler",
  name: "Butler",
  team: "Outsider",
  ability:
    "Each night, choose a player (not yourself): tomorrow, you may only vote if they are voting too.",
  repeat: true,
};

export const butlerHooks: RoleHooks = {
  nightChoice: { label: "Choose master ", allowSelf: false },
};
