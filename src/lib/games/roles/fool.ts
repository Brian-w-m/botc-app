import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const fool: RoleDefinition = {
  id: "fool",
  name: "Fool",
  team: "Townsfolk",
  ability: "Survive the first death that would otherwise kill you.",
};

export const foolHooks: RoleHooks = {
  survivesDeath({ p, services }) {
    if (p.onceUsed || !services.abilityWorks(p)) return false;
    p.onceUsed = true;
    return true;
  },
};
