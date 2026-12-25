import { alignmentOf, makeDrunkThroughNextDay } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const innkeeper: RoleDefinition = {
  id: "innkeeper",
  name: "Innkeeper",
  team: "Townsfolk",
  ability:
    "Each night*, choose 2 players: they can't die tonight, but 1 is drunk until dusk.",
};

export const innkeeperHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  nightChoice: {
    label: "Shelter ",
    allowSelf: true,
    targetCount: 2,
    resolve({ s, p, targets, random, services }) {
      if (!services.abilityWorks(p)) return;
      s.nightPicks[p.id] = targets.map(({ id }) => id);
      const good = targets.filter((player) => alignmentOf(player) === "Good");
      makeDrunkThroughNextDay(
        s,
        services.pick(good.length ? good : targets, random),
      );
    },
  },
  protectsFromDeath({ s, p, target, services }) {
    return (
      s.phase === "night" &&
      p.alive &&
      services.abilityWorks(p) &&
      (s.nightPicks[p.id]?.includes(target.id) ?? false)
    );
  },
};
