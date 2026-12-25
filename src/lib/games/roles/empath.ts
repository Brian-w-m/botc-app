import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const empath: RoleDefinition = {
  id: "empath",
  name: "Empath",
  team: "Townsfolk",
  ability: "Each night, you learn how many of your 2 alive neighbors are evil.",
  wakesOnFirstNight: true,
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
    const spyRegistersGood =
      storytellerDecisions?.playerInformation?.[p.id]?.spyRegistersGood;
    const registrationChoices =
      abilityWorks(p) && chosenCount !== undefined
        ? evilRegistrationChoices(s, p, "empath", chosenCount, spyRegistersGood)
        : undefined;
    const count = abilityWorks(p)
      ? registrationChoices
        ? [a, b].filter((x) =>
            registersEvil(
              x,
              r,
              (x.abilityRole ?? x.realRole) === "spy" &&
                spyRegistersGood !== undefined
                ? !spyRegistersGood
                : registrationChoices[x.id],
            ),
          ).length
        : [a, b].filter((x) =>
            registersEvil(
              x,
              r,
              (x.abilityRole ?? x.realRole) === "spy" &&
                spyRegistersGood !== undefined
                ? !spyRegistersGood
                : undefined,
            ),
          ).length
      : chosenCount !== undefined && chosenCount >= 0 && chosenCount <= 2
        ? chosenCount
        : Math.floor(r() * 3);
    p.info.push(`Empath (Night ${s.day + 1}): ${count}.`);
  },
};
