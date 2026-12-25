import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const zombuul: RoleDefinition = {
  id: "zombuul",
  name: "Zombuul",
  team: "Demon",
  ability:
    "Each night*, if no-one died today, choose a player: they die. The 1st time you die, you live but register as dead.",
};

export const zombuulHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight && !s.dayDeathOccurred,
  survivesDeath({ p, services }) {
    if (p.registersDead || !services.abilityWorks(p)) return false;
    p.registersDead = true;
    return true;
  },
  nightChoice: {
    label: "Attack ",
    allowSelf: true,
    resolve({ s, p, targets: [target], random, services }) {
      if (services.abilityWorks(p)) services.kill(s, target, "demon", random);
    },
  },
};
