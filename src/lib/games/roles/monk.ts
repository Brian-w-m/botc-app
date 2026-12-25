import type { RoleDefinition } from "../role-definition";
import { abilityWorks } from "../clocktower-state";
import type { RoleHooks } from "./hooks";

export const monk: RoleDefinition = {
  id: "monk",
  name: "Monk",
  team: "Townsfolk",
  ability:
    "Each night*, choose a player (not yourself): they are safe from the Demon tonight.",
  repeat: true,
};

export const monkHooks: RoleHooks = {
  nightChoice: { label: "Protect ", allowSelf: false },
  protectsFromDemon(state, player, target) {
    return (
      player.alive &&
      player.realRole !== "marionette" &&
      player.realRole !== "lunatic" &&
      abilityWorks(player) &&
      (player.realRole !== "cannibal" || state.cannibalRole === "monk") &&
      state.nightPicks[player.id]?.[0] === target.id
    );
  },
};
