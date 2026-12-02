import type { RoleHooks } from "./hooks";

export const soldierHooks: RoleHooks = {
  protectsFromDemon(_state, player, target) {
    return player.id === target.id && !player.poisoned;
  },
};
