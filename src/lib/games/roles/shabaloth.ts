import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const shabaloth: RoleDefinition = {
  id: "shabaloth",
  name: "Shabaloth",
  team: "Demon",
  ability:
    "After the first night, attack two players in order. A dead player attacked the previous night may return to life.",
};

export const shabalothHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  beforeNightChoice({ s, p, random, storytellerDecisions, services }) {
    if (!services.abilityWorks(p)) return;
    const previousTargets = s.previousNightPicks?.[p.id] ?? [];
    const dead = s.players.filter(
      (player) => !player.alive && previousTargets.includes(player.id),
    );
    // Default Storyteller policy makes revival occasional.
    if (dead.length && random() < 0.25)
      services.revive(
        s,
        services.pick(dead, random),
        shabaloth.id,
        random,
        storytellerDecisions,
      );
  },
  nightChoice: {
    label: "Attack ",
    allowSelf: true,
    targetCount: 2,
    resolve({ s, p, targets, random, services }) {
      if (!services.abilityWorks(p)) return;
      s.nightPicks[p.id] = targets.map(({ id }) => id);
      for (const target of targets) services.kill(s, target, "demon", random);
    },
  },
};
