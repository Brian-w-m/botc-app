import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const poisoner: RoleDefinition = {
  id: "poisoner",
  name: "Poisoner",
  team: "Minion",
  ability:
    "Each night, choose a player: they are poisoned tonight and tomorrow day.",
  repeat: true,
};

export const poisonerHooks: RoleHooks = {
  nightChoice: {
    label: "Poison ",
    allowSelf: true,
    resolve({ s, p, targets, services: { abilityWorks } }) {
      const [target] = targets;
      for (const previous of s.players)
        if (previous.poisonedBy === p.id) {
          previous.poisoned = false;
          delete previous.poisonedBy;
        }
      const poisonWorks = abilityWorks(p);
      if (poisonWorks) {
        target.poisoned = true;
        target.poisonedBy = p.id;
      }
      s.nightPicks[p.id] = [target.id];
    },
  },
};
