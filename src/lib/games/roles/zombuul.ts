import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const zombuul: RoleDefinition = {
  id: "zombuul",
  name: "Zombuul",
  team: "Demon",
  ability:
    "After the first night, attack if nobody died that day. The first time you would die, you appear dead and secretly stay alive.",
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
