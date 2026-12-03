import { registersAlive } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const professor: RoleDefinition = {
  id: "professor",
  name: "Professor",
  team: "Townsfolk",
  ability:
    "Once per game after the first night, choose a dead player. If they are Townsfolk, they return to life.",
};

export const professorHooks: RoleHooks = {
  shouldWake: ({ s, p }) => !s.firstNight && !p.onceUsed,
  nightChoice: {
    label: "Revive ",
    allowSelf: false,
    passLabel: "Save ability for later",
    canTarget: ({ target }) => !registersAlive(target),
    resolve({
      s,
      p,
      targets: [target],
      random,
      storytellerDecisions,
      services,
    }) {
      p.onceUsed = true;
      if (services.abilityWorks(p) && target.team === "Townsfolk")
        services.revive(s, target, professor.id, random, storytellerDecisions);
    },
  },
};
