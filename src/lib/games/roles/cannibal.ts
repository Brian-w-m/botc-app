import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const cannibal: RoleDefinition = {
  id: "cannibal",
  name: "Cannibal",
  team: "Townsfolk",
  ability:
    "You have the ability of the recently killed executee. If they are evil, you are poisoned until a good player dies by execution.",
  repeat: true,
};

export const cannibalHooks: RoleHooks = {
  afterDeath({ s, p, target, cause }) {
    if (p.realRole !== "cannibal" || cause !== "execution") return;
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
