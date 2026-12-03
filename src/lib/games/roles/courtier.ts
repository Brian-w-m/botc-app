import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const courtier: RoleDefinition = {
  id: "courtier",
  name: "Courtier",
  team: "Townsfolk",
  ability:
    "Once per game at night, choose a character to make drunk for three nights and days.",
};

export const courtierHooks: RoleHooks = {
  shouldWake: ({ p }) => !p.onceUsed,
  nightChoice: {
    label: "Make drunk: ",
    allowSelf: true,
    characterOnly: true,
    passLabel: "Save ability for later",
    characterChoice({ s, p, character, services }) {
      p.onceUsed = true;
      if (!services.abilityWorks(p)) return;
      const chosen = s.players.find(
        ({ realRole }) => realRole === character.id,
      );
      if (chosen)
        chosen.drunkThroughDay = Math.max(
          chosen.drunkThroughDay ?? 0,
          s.day + 3,
        );
    },
  },
};
