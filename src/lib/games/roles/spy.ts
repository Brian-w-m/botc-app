import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const spy: RoleDefinition = {
  id: "spy",
  name: "Spy",
  team: "Minion",
  ability:
    "Each night, you see the Grimoire. You might register as good & as a Townsfolk or Outsider, even if dead.",
  repeat: true,
};

export const spyHooks: RoleHooks = {
  automaticNight({ s, p, services: { roleMap, abilityWorks } }) {
    if (abilityWorks(p))
      p.info.push(
        `Grimoire: ${s.players.map((x) => `${x.name} — ${roleMap[x.realRole].name}${x.alive ? "" : " (dead)"}${x.poisoned || x.pukkaPoisoned ? " (poisoned)" : ""}${x.drunkThroughDay !== undefined ? " (drunk)" : ""}`).join("; ")}`,
      );
  },
};
