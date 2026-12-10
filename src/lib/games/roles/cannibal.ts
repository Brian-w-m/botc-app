import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";
import { grandmotherHooks } from "./grandmother";

export const cannibal: RoleDefinition = {
  id: "cannibal",
  name: "Cannibal",
  team: "Townsfolk",
  ability:
    "You have the ability of the recently killed executee. If they are evil, you are poisoned until a good player dies by execution.",
  repeat: true,
};

export const cannibalHooks: RoleHooks = {
  afterDeath(context) {
    const { s, p, target, cause } = context;
    if (p.realRole !== "cannibal") return;
    if (s.cannibalRole === "grandmother")
      grandmotherHooks.afterDeath?.(context);
    if (cause !== "execution") return;
    delete p.grandchildId;
    s.cannibalRole = target.realRole;
    p.abilityRole = target.realRole;
    s.cannibalFirstInfoUsed = false;
    p.onceUsed = false;
    const goodExecutee =
      target.team === "Townsfolk" || target.team === "Outsider";
    s.cannibalPoisoned = !goodExecutee;
    p.poisoned = !goodExecutee;
  },
};
