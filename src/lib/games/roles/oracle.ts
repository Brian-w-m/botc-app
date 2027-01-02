import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const oracle: RoleDefinition = {
  id: "oracle",
  name: "Oracle",
  team: "Townsfolk",
  ability: "Each night*, you learn how many dead players are evil.",
  repeat: true,
};

export const oracleHooks: RoleHooks = {
  automaticNight({
    s,
    p,
    random,
    storytellerDecisions,
    services: { registersEvil, abilityWorks },
  }) {
    const dead = s.players.filter(({ alive }) => !alive);
    const spyRegistersGood =
      storytellerDecisions?.playerInformation?.[p.id]?.spyRegistersGood;
    const count = abilityWorks(p)
      ? dead.filter((player) =>
          registersEvil(
            player,
            random,
            (player.abilityRole ?? player.realRole) === "spy" &&
              spyRegistersGood !== undefined
              ? !spyRegistersGood
              : undefined,
          ),
        ).length
      : (storytellerDecisions?.playerInformation?.[p.id]?.count ??
        Math.floor(random() * (dead.length + 1)));
    p.info.push(
      `Oracle (Night ${s.day + 1}): ${count} dead player${count === 1 ? " is" : "s are"} evil.`,
    );
  },
};
