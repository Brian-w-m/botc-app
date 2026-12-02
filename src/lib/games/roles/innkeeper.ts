import { makeDrunkThroughNextDay } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const innkeeper: RoleDefinition = {
  id: "innkeeper",
  name: "Innkeeper",
  team: "Townsfolk",
  ability:
    "After the first night, choose two players to keep alive tonight. One becomes drunk until the following dusk.",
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
      const good = targets.filter(
        ({ team }) => team === "Townsfolk" || team === "Outsider",
      );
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
