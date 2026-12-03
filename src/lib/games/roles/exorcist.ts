import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const exorcist: RoleDefinition = {
  id: "exorcist",
  name: "Exorcist",
  team: "Townsfolk",
  ability:
    "After the first night, select a different player each night. If you pick the Demon, they learn who picked them and miss their own wake.",
};

export const exorcistHooks: RoleHooks = {
  shouldWake: ({ s }) => !s.firstNight,
  nightChoice: {
    label: "Choose ",
    allowSelf: true,
    canTarget: ({ s, p, target }) =>
      s.previousNightPicks?.[p.id]?.[0] !== target.id,
    resolve({ s, p, targets: [target], services }) {
      s.nightPicks[p.id] = [target.id];
      if (!target.alive || target.team !== "Demon" || !services.abilityWorks(p))
        return;
      (s.blockedNightWakeIds ??= []).push(target.id);
      target.info.push(
        `${p.name}, the Exorcist, stopped your ability wake tonight.`,
      );
    },
  },
};
