import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const pacifist: RoleDefinition = {
  id: "pacifist",
  name: "Pacifist",
  team: "Townsfolk",
  ability: "A good player may survive execution while your ability is working.",
};

export const pacifistHooks: RoleHooks = {
  protectsFromDeath({
    p,
    target,
    cause,
    random,
    storytellerDecisions,
    services,
  }) {
    return (
      cause === "execution" &&
      p.alive &&
      services.abilityWorks(p) &&
      (target.team === "Townsfolk" || target.team === "Outsider") &&
      (storytellerDecisions?.pacifistSavesExecution ?? random() < 0.2)
    );
  },
};
