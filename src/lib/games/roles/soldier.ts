import type { RoleDefinition } from "../role-definition";
import { abilityWorks } from "../clocktower-state";
import type { RoleHooks } from "./hooks";

export const soldier: RoleDefinition = {
  id: "soldier",
  name: "Soldier",
  team: "Townsfolk",
  ability: "The Demon cannot kill you at night.",
};

export const soldierHooks: RoleHooks = {
  protectsFromDemon(_state, player, target) {
    return (
      player.id === target.id &&
      player.realRole !== "marionette" &&
      player.realRole !== "lunatic" &&
      abilityWorks(player)
    );
  },
};
