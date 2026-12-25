import { makeDrunkThroughNextDay } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const minstrel: RoleDefinition = {
  id: "minstrel",
  name: "Minstrel",
  team: "Townsfolk",
  ability:
    "When a Minion dies by execution, all other players (except Travellers) are drunk until dusk tomorrow.",
};

export const minstrelHooks: RoleHooks = {
  afterDeath({ s, p, target, cause, services }) {
    if (
      cause !== "execution" ||
      target.team !== "Minion" ||
      !services.abilityWorks(p)
    )
      return;
    for (const player of s.players)
      if (player.id !== p.id) makeDrunkThroughNextDay(s, player);
  },
};
