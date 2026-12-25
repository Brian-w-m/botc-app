import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const fool: RoleDefinition = {
  id: "fool",
  name: "Fool",
  team: "Townsfolk",
  ability: "The 1st time you die, you don't.",
};

export const foolHooks: RoleHooks = {
  survivesDeath({ p, services }) {
    if (p.onceUsed || !services.abilityWorks(p)) return false;
    p.onceUsed = true;
    return true;
  },
};
