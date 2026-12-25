import { makeDrunkThroughNextDay, registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const sailor: RoleDefinition = {
  id: "sailor",
  name: "Sailor",
  team: "Townsfolk",
  ability:
    "Each night, choose an alive player: either you or they are drunk until dusk. You can't die.",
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
