import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const exorcist: RoleDefinition = {
  id: "exorcist",
  name: "Exorcist",
  team: "Townsfolk",
  ability:
    "Each night*, choose a player (different to last night): the Demon, if chosen, learns who you are then doesn't wake tonight.",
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
