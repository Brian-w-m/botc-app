import type { RoleDefinition } from "../role-definition";
import { alignmentOf, maxFalseOracleCount } from "../clocktower-state";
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
    const maxFalseCount = maxFalseOracleCount(
      dead.length,
      s.players.filter((player) => alignmentOf(player) === "Evil").length,
    );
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
      : (() => {
          const chosenCount =
            storytellerDecisions?.playerInformation?.[p.id]?.count;
          return chosenCount !== undefined &&
            chosenCount >= 0 &&
            chosenCount <= maxFalseCount
            ? chosenCount
            : Math.floor(random() * (maxFalseCount + 1));
        })();
    p.info.push(
      `Oracle (Night ${s.day + 1}): ${count} dead player${count === 1 ? " is" : "s are"} evil.`,
    );
  },
};
