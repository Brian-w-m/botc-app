import { registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const devilsAdvocate: RoleDefinition = {
  id: "devils-advocate",
  name: "Devil’s Advocate",
  team: "Minion",
  ability:
    "Each night, choose a living player (different to last night): if executed tomorrow, they don't die.",
};

export const devilsAdvocateHooks: RoleHooks = {
  nightChoice: {
    label: "Shield from execution: ",
    allowSelf: true,
    canTarget: ({ s, p, target }) =>
      registersAlive(target) && s.previousNightPicks?.[p.id]?.[0] !== target.id,
  },
  protectsFromDeath({ s, p, target, cause, services }) {
    return (
      cause === "execution" &&
      p.alive &&
      services.abilityWorks(p) &&
      s.nightPicks[p.id]?.[0] === target.id
    );
  },
};
