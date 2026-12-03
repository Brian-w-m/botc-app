import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const butler: RoleDefinition = {
  id: "butler",
  name: "Butler",
  team: "Outsider",
  ability: "Each night choose a player; you may vote only when they vote.",
  repeat: true,
};

export const butlerHooks: RoleHooks = {
  nightChoice: { label: "Choose master ", allowSelf: false },
};
