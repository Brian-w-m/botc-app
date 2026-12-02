import { makeDrunkThroughNextDay, registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const sailor: RoleDefinition = {
  id: "sailor",
  name: "Sailor",
  team: "Townsfolk",
  ability:
    "Choose a living player each night. One of you becomes drunk until dusk. You survive death while sober.",
};

export const sailorHooks: RoleHooks = {
  nightChoice: {
    label: "Drink with ",
    allowSelf: true,
    canTarget: ({ target }) => registersAlive(target),
    resolve({ s, p, targets: [target], services }) {
      if (!services.abilityWorks(p)) return;
      // Default Storyteller policy favors making a chosen Townsfolk drunk.
      makeDrunkThroughNextDay(s, target.team === "Townsfolk" ? target : p);
    },
  },
  protectsFromDeath({ p, target, services }) {
    return p.id === target.id && services.abilityWorks(p);
  },
};
