import type { RoleHooks } from "./hooks";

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
      services: { abilityWorks },
    }) {
      const certainYes = targets.some(
        (x) => x.team === "Demon" || x.redHerring,
      );
      const hasRecluse = targets.some(
        (x) => x.realRole === "recluse" && abilityWorks(x),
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
