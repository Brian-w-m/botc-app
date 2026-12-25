import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const po: RoleDefinition = {
  id: "po",
  name: "Po",
  team: "Demon",
  ability:
    "Each night*, you may choose a player: they die. If your last choice was no-one, choose 3 players tonight.",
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
