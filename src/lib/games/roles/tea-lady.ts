import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const teaLady: RoleDefinition = {
  id: "tea-lady",
  name: "Tea Lady",
  team: "Townsfolk",
  ability: "Keep both living neighbors safe from death while both are good.",
};

export const teaLadyHooks: RoleHooks = {
  protectsFromDeath({ s, p, target, services }) {
    if (!p.alive || !services.abilityWorks(p)) return false;
    const [left, right] = services.neighbors(s, p);
    if (left.id === right.id) return false;
    const isGood = (team: string) =>
      team === "Townsfolk" || team === "Outsider";
    return (
      (left.id === target.id || right.id === target.id) &&
      isGood(left.team) &&
      isGood(right.team)
    );
  },
};
