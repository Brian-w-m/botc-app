import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const fortuneTeller: RoleDefinition = {
  id: "fortune-teller",
  name: "Fortune Teller",
  team: "Townsfolk",
  ability:
    "Each night, choose 2 players: you learn if either is a Demon. There is a good player that registers as a Demon to you.",
  repeat: true,
  wakesOnFirstNight: true,
};

export const fortuneTellerHooks: RoleHooks = {
  nightChoice: {
    label: "Check ",
    allowSelf: true,
    targetCount: 2,
    resolve({
      s,
      p,
      targets,
      random,
      storytellerDecisions,
      services: { abilityWorks, effectiveRole },
    }) {
      const certainYes = targets.some(
        (x) => x.team === "Demon" || x.redHerring,
      );
      const hasRecluse = targets.some(
        (x) => effectiveRole(x) === "recluse" && abilityWorks(x),
      );
      let yes =
        certainYes ||
        (hasRecluse &&
          (storytellerDecisions?.fortuneTellerResult ?? random() < 0.5));
      if (!abilityWorks(p)) {
        yes = storytellerDecisions?.fortuneTellerResult ?? random() < 0.5;
      }
      p.info.push(
        `Fortune Teller (Night ${s.day + 1}): ${yes ? "yes" : "no"}.`,
      );
    },
  },
};
