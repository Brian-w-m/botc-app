import { registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const chambermaid: RoleDefinition = {
  id: "chambermaid",
  name: "Chambermaid",
  team: "Townsfolk",
  ability:
    "Each night, choose 2 alive players (not yourself): you learn how many woke tonight due to their ability.",
};

export const chambermaidHooks: RoleHooks = {
  nightChoice: {
    label: "Count wakes for ",
    allowSelf: false,
    targetCount: 2,
    canTarget: ({ target }) => registersAlive(target),
    resolve({ s, p, targets, random, storytellerDecisions, services }) {
      const count = services.abilityWorks(p)
        ? targets.filter(({ id }) => s.wokeTonight?.includes(id)).length
        : (storytellerDecisions?.playerInformation?.[p.id]?.count ??
          Math.floor(random() * 3));
      p.info.push(`Chambermaid (Night ${s.day + 1}): ${count}.`);
    },
  },
};
