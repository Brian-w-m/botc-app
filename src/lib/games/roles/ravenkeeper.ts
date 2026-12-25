import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const ravenkeeper: RoleDefinition = {
  id: "ravenkeeper",
  name: "Ravenkeeper",
  team: "Townsfolk",
  ability:
    "If you die at night, you are woken to choose a player: you learn their character.",
  repeat: true,
};

export const ravenkeeperHooks: RoleHooks = {
  shouldWake: ({ p }) => !p.alive,
  nightChoice: {
    label: "Learn about ",
    allowSelf: true,
    resolve({
      p,
      targets,
      random,
      storytellerDecisions,
      services: { roles, roleMap, byTeam, pick, abilityWorks, effectiveRole },
    }) {
      const [target] = targets;
      let revealedRole = target.realRole;
      if (!abilityWorks(p))
        revealedRole = roles.some(
          (role) => role.id === storytellerDecisions?.ravenkeeperRevealRole,
        )
          ? (storytellerDecisions?.ravenkeeperRevealRole ??
            pick(roles, random).id)
          : pick(roles, random).id;
      else if (effectiveRole(target) === "recluse" && abilityWorks(target)) {
        const possibleRegistrations = byTeam("Minion").concat(byTeam("Demon"));
        const chosenRegistration = possibleRegistrations.includes(
          storytellerDecisions?.ravenkeeperRevealRole ?? "",
        )
          ? storytellerDecisions!.ravenkeeperRevealRole
          : undefined;
        if (chosenRegistration || random() < 0.5)
          revealedRole =
            chosenRegistration ?? pick(possibleRegistrations, random);
      } else if (effectiveRole(target) === "spy" && abilityWorks(target)) {
        const possibleRegistrations = byTeam("Townsfolk").concat(
          byTeam("Outsider"),
        );
        const chosenRegistration = possibleRegistrations.includes(
          storytellerDecisions?.ravenkeeperRevealRole ?? "",
        )
          ? storytellerDecisions!.ravenkeeperRevealRole
          : undefined;
        if (chosenRegistration || random() < 0.75)
          revealedRole =
            chosenRegistration ?? pick(possibleRegistrations, random);
      }
      p.info.push(
        `Ravenkeeper: ${target.name} is ${roleMap[revealedRole].name}.`,
      );
    },
  },
};
