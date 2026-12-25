import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const mastermind: RoleDefinition = {
  id: "mastermind",
  name: "Mastermind",
  team: "Minion",
  ability:
    "If the Demon dies by execution (ending the game), play for 1 more day. If a player is then executed, their team loses.",
};

export const mastermindHooks: RoleHooks = {
  afterDeath({ s, p, target, cause, services }) {
    if (
      cause === "execution" &&
      target.team === "Demon" &&
      services.abilityWorks(p) &&
      !s.players.some((player) => player.team === "Demon" && player.alive)
    ) {
      s.mastermindFinalDay = s.day + 1;
      s.endReason = null;
    }
  },
};
