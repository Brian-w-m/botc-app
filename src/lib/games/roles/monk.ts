import { abilityWorks } from "../clocktower-state";
import type { RoleHooks } from "./hooks";

export const monkHooks: RoleHooks = {
  nightChoice: { label: "Protect ", allowSelf: false },
  protectsFromDemon(state, player, target) {
    return (
      player.alive &&
      abilityWorks(player) &&
      state.nightPicks[player.id]?.[0] === target.id
    );
  },
};
