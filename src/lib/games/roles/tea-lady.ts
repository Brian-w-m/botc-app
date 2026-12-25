import { alignmentOf } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const teaLady: RoleDefinition = {
  id: "tea-lady",
  name: "Tea Lady",
  team: "Townsfolk",
  ability: "If both your alive neighbors are good, they can't die.",
};

export const teaLadyHooks: RoleHooks = {
  protectsFromDeath({ s, p, target, services }) {
    if (!p.alive || !services.abilityWorks(p)) return false;
    const [left, right] = services.neighbors(s, p);
    if (left.id === right.id) return false;
    return (
      (left.id === target.id || right.id === target.id) &&
      alignmentOf(left) === "Good" &&
      alignmentOf(right) === "Good"
    );
  },
};
