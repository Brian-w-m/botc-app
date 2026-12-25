import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const gambler: RoleDefinition = {
  id: "gambler",
  name: "Gambler",
  team: "Townsfolk",
  ability:
    "Each night*, choose a player & guess their character: if you guess wrong, you die.",
};

export const gamblerHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  nightChoice: {
    label: "Guess ",
    allowSelf: true,
    characterChoice({ s, p, target, character, random, services }) {
      if (
        target &&
        target.realRole !== character.id &&
        services.abilityWorks(p)
      )
        services.kill(s, p, "gambler", random);
    },
  },
};
