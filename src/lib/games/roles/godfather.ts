import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const godfather: RoleDefinition = {
  id: "godfather",
  name: "Godfather",
  team: "Minion",
  outsiderAdjustment: [-1, 1],
  ability:
    "Setup has one more or one fewer Outsider. Learn which Outsiders are in play. After a day when one dies, choose a player to kill that night.",
};

export const godfatherHooks: RoleHooks = {
  shouldWake: ({ s }) => s.firstNight || Boolean(s.outsiderDiedToday),
  openingNight({ s, p, services }) {
    const outsiders = services.abilityWorks(p)
      ? s.players
          .filter(({ team }) => team === "Outsider")
          .map(({ realRole }) => realRole)
      : [];
    const names = outsiders.map((id) => services.roleMap[id].name);
    p.info.push(
      names.length
        ? `Outsiders in play: ${names.join(", ")}.`
        : "No Outsiders are in play.",
    );
  },
  nightChoice: {
    label: "Take revenge on ",
    allowSelf: true,
    resolve({ s, p, targets: [target], random, services }) {
      if (services.abilityWorks(p))
        services.kill(s, target, "godfather", random);
    },
  },
};
