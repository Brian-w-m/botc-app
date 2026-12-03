import { registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const chambermaid: RoleDefinition = {
  id: "chambermaid",
  name: "Chambermaid",
  team: "Townsfolk",
  ability:
    "Each night, check two other living players to learn how many woke for their own abilities.",
};

export const chambermaidHooks: RoleHooks = {
  nightChoice: {
    label: "Count wakes for ",
    allowSelf: false,
    targetCount: 2,
    canTarget: ({ target }) => registersAlive(target),
    resolve({ s, p, targets, random, services }) {
      const count = services.abilityWorks(p)
        ? targets.filter(({ id }) => s.wokeTonight?.includes(id)).length
        : Math.floor(random() * 3);
      p.info.push(`Chambermaid (Night ${s.day + 1}): ${count}.`);
    },
  },
};
