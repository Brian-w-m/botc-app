import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const empath: RoleDefinition = {
  id: "empath",
  name: "Empath",
  team: "Townsfolk",
  ability: "Each night, learn how many alive neighbors are evil.",
  repeat: true,
};

export const empathHooks: RoleHooks = {
  automaticNight({
    s,
    p,
    random: r,
    storytellerDecisions,
    services: {
      neighbors,
      abilityWorks,
      evilRegistrationChoices,
      registersEvil,
    },
  }) {
    const [a, b] = neighbors(s, p);
    const chosenCount = storytellerDecisions?.playerInformation?.[p.id]?.count;
    const registrationChoices =
      abilityWorks(p) && chosenCount !== undefined
        ? evilRegistrationChoices(s, p, "empath", chosenCount)
        : undefined;
    const count = abilityWorks(p)
      ? registrationChoices
        ? [a, b].filter((x) => registersEvil(x, r, registrationChoices[x.id]))
            .length
        : [a, b].filter((x) => registersEvil(x, r)).length
      : chosenCount !== undefined && chosenCount >= 0 && chosenCount <= 2
        ? chosenCount
        : Math.floor(r() * 3);
    p.info.push(`Empath (Night ${s.day + 1}): ${count}.`);
  },
};
