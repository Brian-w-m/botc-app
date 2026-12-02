import type { RoleHooks } from "./hooks";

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
        (storytellerDecisions?.spyVirginRegistersTownsfolk ?? random() < 0.25));
    return registersAsTownsfolk && abilityWorks(p);
  },
};
