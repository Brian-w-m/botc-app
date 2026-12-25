import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const virgin: RoleDefinition = {
  id: "virgin",
  name: "Virgin",
  team: "Townsfolk",
  ability:
    "The 1st time you are nominated, if the nominator is a Townsfolk, they are executed immediately.",
  once: true,
};

export const virginHooks: RoleHooks = {
  executesNominator({
    s,
    p,
    nominator,
    random,
    storytellerDecisions,
    services: { abilityWorks },
  }) {
    if (!p.alive || s.virginSpent) return false;
    s.virginSpent = true;
    const registersAsTownsfolk =
      nominator.team === "Townsfolk" ||
      (nominator.realRole === "spy" &&
        abilityWorks(nominator) &&
        (storytellerDecisions?.spyVirginRegistersTownsfolk ?? random() < 0.75));
    return registersAsTownsfolk && abilityWorks(p);
  },
};
