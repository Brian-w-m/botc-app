import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const assassin: RoleDefinition = {
  id: "assassin",
  name: "Assassin",
  team: "Minion",
  ability:
    "Once per game, at night*, choose a player: they die, even if for some reason they could not.",
};

export const assassinHooks: RoleHooks = {
  shouldWake: ({ s, p }) => !s.firstNight && !p.onceUsed,
  nightChoice: {
    label: "Assassinate ",
    allowSelf: true,
    handlesTargetEffects: true,
    passLabel: "Save ability for later",
    resolve({ s, p, targets: [target], random, services }) {
      p.onceUsed = true;
      const attackWorks = services.abilityWorks(p);
      services.chooseNightTarget(s, p, target);
      if (attackWorks) services.kill(s, target, "assassin", random);
    },
  },
};
