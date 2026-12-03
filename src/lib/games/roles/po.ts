import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const po: RoleDefinition = {
  id: "po",
  name: "Po",
  team: "Demon",
  ability:
    "After the first night, attack one player or wait. After waiting, you must choose three players the next time you act.",
};

export const poHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  nightChoice: {
    label: "Attack ",
    allowSelf: true,
    handlesTargetEffects: true,
    passLabel: "Wait and charge",
    canPass: ({ p }) => !p.poCharged,
    onPass({ p }) {
      p.poCharged = true;
    },
    canTarget: ({ p, target }) => !p.poPendingTargets?.includes(target.id),
    resolve({ s, p, targets: [target], random, services }) {
      if (!p.poCharged) {
        services.chooseNightTarget(s, p, target);
        if (services.abilityWorks(p)) services.kill(s, target, "demon", random);
        return;
      }

      const pending = (p.poPendingTargets ??= []);
      pending.push(target.id);
      if (pending.length < 3) {
        s.queue.unshift({ playerId: p.id, kind: po.id });
        return;
      }

      p.poCharged = false;
      delete p.poPendingTargets;
      for (const id of pending) {
        const victim = s.players.find((player) => player.id === id);
        if (!victim) continue;
        services.chooseNightTarget(s, p, victim);
        if (services.abilityWorks(p)) services.kill(s, victim, "demon", random);
      }
    },
  },
};
