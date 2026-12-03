import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const mastermind: RoleDefinition = {
  id: "mastermind",
  name: "Mastermind",
  team: "Minion",
  ability:
    "If an execution kills the last Demon, play one more day. Evil wins only if a good player is executed on that day.",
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
