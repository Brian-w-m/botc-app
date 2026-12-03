import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const tinker: RoleDefinition = {
  id: "tinker",
  name: "Tinker",
  team: "Outsider",
  ability:
    "The Storyteller may cause your death without another player's attack.",
};

export const tinkerHooks: RoleHooks = {
  beforeDusk({ s, p, random, storytellerDecisions, services }) {
    if (storytellerDecisions?.tinkerDies !== "day" || !services.abilityWorks(p))
      return;
    services.kill(s, p, "tinker", random, storytellerDecisions);
    if (!p.alive) s.notices.push(`${p.name} died during the day.`);
  },
  beforeNightChoice({ s, p, random, storytellerDecisions, services }) {
    if (!services.abilityWorks(p)) return;
    const decision = storytellerDecisions?.tinkerDies;
    // The automated Storyteller avoids ending the game with this decision.
    const dies = decision
      ? decision === "night"
      : !s.firstNight && services.alive(s).length > 3 && random() < 0.15;
    if (dies) services.kill(s, p, "tinker", random, storytellerDecisions);
  },
};
