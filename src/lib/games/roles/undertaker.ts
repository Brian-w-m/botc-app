import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const undertaker: RoleDefinition = {
  id: "undertaker",
  name: "Undertaker",
  team: "Townsfolk",
  ability: "Each night*, you learn which character died by execution today.",
  repeat: true,
};

export const undertakerHooks: RoleHooks = {
  automaticNight({
    s,
    p,
    random: r,
    storytellerDecisions,
    services: { roles, roleMap, byTeam, pick, abilityWorks },
  }) {
    const executed = s.players.find((x) => x.id === s.priorExecution);
    if (executed) {
      let shown = executed.realRole;
      if (!abilityWorks(p)) {
        const chosenRole =
          storytellerDecisions?.playerInformation?.[p.id]?.roleId;
        shown =
          chosenRole && roleMap[chosenRole] ? chosenRole : pick(roles, r).id;
      } else if (executed.realRole === "recluse" && abilityWorks(executed)) {
        const possibleRoles = byTeam("Minion").concat(byTeam("Demon"));
        const selectedRole =
          storytellerDecisions?.playerInformation?.[p.id]?.roleId;
        if (selectedRole === "recluse") shown = "recluse";
        else if (selectedRole && possibleRoles.includes(selectedRole))
          shown = selectedRole;
        else if (r() < 0.5) shown = pick(possibleRoles, r);
      } else if (executed.realRole === "spy" && abilityWorks(executed)) {
        const possibleRoles = byTeam("Townsfolk").concat(byTeam("Outsider"));
        const selectedRole =
          storytellerDecisions?.playerInformation?.[p.id]?.roleId;
        if (selectedRole === "spy") shown = "spy";
        else if (selectedRole && possibleRoles.includes(selectedRole))
          shown = selectedRole;
        else if (r() < 0.75) shown = pick(possibleRoles, r);
      }
      p.info.push(
        `Undertaker (Night ${s.day + 1}): the executed player was ${roleMap[shown].name}.`,
      );
    }
  },
};
