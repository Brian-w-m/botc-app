import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const vigormortis: RoleDefinition = {
  id: "vigormortis",
  name: "Vigormortis",
  team: "Demon",
  outsiderAdjustment: -1,
  ability:
    "Each night*, choose a player: they die. Minions you kill keep their ability & poison 1 Townsfolk neighbor. [-1 Outsider]",
  repeat: true,
};

export const vigormortisHooks: RoleHooks = {
  nightChoice: {
    label: "Choose to kill ",
    allowSelf: true,
    resolve({ s, p, targets, random, storytellerDecisions, services }) {
      const [target] = targets;
      s.nightPicks[p.id] = [target.id];
      if (!services.abilityWorks(p)) return;
      const wasMinion = target.team === "Minion";
      services.kill(s, target, "demon", random, storytellerDecisions);
      if (!wasMinion || target.alive) return;
      (s.vigormortisVictims ??= []).push(target.id);
      const index = s.order.indexOf(target.id);
      const neighbors = [-1, 1].flatMap((direction) => {
        for (let distance = 1; distance < s.order.length; distance++) {
          const id =
            s.order[
              (index + direction * distance + s.order.length) % s.order.length
            ];
          const candidate = s.players.find((player) => player.id === id);
          if (candidate?.team === "Townsfolk") return [candidate];
        }
        return [];
      });
      if (neighbors.length) {
        const poisoned =
          neighbors.find(
            ({ id }) => id === storytellerDecisions?.vigormortisPoisonTargetId,
          ) ?? services.pick(neighbors, random);
        (s.vigormortisPoisonTargets ??= []).push(poisoned.id);
        poisoned.poisoned = true;
      }
    },
  },
};
