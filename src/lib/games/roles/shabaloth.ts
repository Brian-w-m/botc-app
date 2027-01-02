import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const shabaloth: RoleDefinition = {
  id: "shabaloth",
  name: "Shabaloth",
  team: "Demon",
  ability:
    "Each night*, choose 2 players: they die. A dead player you chose last night might be regurgitated.",
};

export const shabalothHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  beforeNightChoice({ s, p, random, storytellerDecisions, services }) {
    if (!services.abilityWorks(p)) return;
    const previousTargets = s.previousNightPicks?.[p.id] ?? [];
    const dead = s.players.filter(
      (player) => !player.alive && previousTargets.includes(player.id),
    );
    const chosenId = storytellerDecisions?.shabalothRegurgitatePlayerId;
    const chosen = dead.find(({ id }) => id === chosenId);
    if (chosen) {
      services.revive(s, chosen, shabaloth.id, random, storytellerDecisions);
    } else if (chosenId === undefined && dead.length && random() < 0.25) {
      services.revive(
        s,
        services.pick(dead, random),
        shabaloth.id,
        random,
        storytellerDecisions,
      );
    }
  },
  nightChoice: {
    label: "Attack ",
    allowSelf: true,
    handlesTargetEffects: true,
    targetCount: 2,
    resolve({ s, p, targets, random, services }) {
      for (const target of targets) {
        services.chooseNightTarget(s, p, target);
        if (!services.abilityWorks(p)) continue;
        (s.nightPicks[p.id] ??= []).push(target.id);
        services.kill(s, target, "demon", random);
      }
    },
  },
};
