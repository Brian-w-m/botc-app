import { alignmentOf } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const grandmother: RoleDefinition = {
  id: "grandmother",
  name: "Grandmother",
  team: "Townsfolk",
  first: true,
  ability:
    "You start knowing a good player & their character. If the Demon kills them, you die too.",
};

export const grandmotherHooks: RoleHooks = {
  automaticNight({ s, p, random, storytellerDecisions, services }) {
    const good = (team: string) => team === "Townsfolk" || team === "Outsider";
    const others = s.players.filter((player) => player.id !== p.id);
    const candidates = others.filter(
      (player) => player.alive && alignmentOf(player) === "Good",
    );
    if (!candidates.length) return;
    const decision = storytellerDecisions?.playerInformation?.[p.id];
    const child =
      candidates.find(({ id }) => id === decision?.grandchildPlayerId) ??
      services.pick(candidates, random);
    p.grandchildId = child.id;
    if (services.abilityWorks(p)) {
      p.info.push(
        `Your grandchild is ${child.name}, the ${services.roleMap[child.realRole].name}.`,
      );
    } else {
      const shownPlayer =
        others.find(({ id }) => id === decision?.firstTargetPlayerId) ??
        services.pick(others, random);
      const role =
        services.roles.find(
          ({ id }) => id === decision?.roleId && id !== grandmother.id,
        ) ??
        services.pick(
          services.roles.filter(
            ({ id, team }) => id !== grandmother.id && good(team),
          ),
          random,
        );
      p.info.push(`Your grandchild is ${shownPlayer.name}, the ${role.name}.`);
    }
  },
  afterDeath({ s, p, target, cause, random, services }) {
    if (
      cause === "demon" &&
      p.grandchildId === target.id &&
      services.abilityWorks(p)
    )
      services.kill(s, p, "grandmother", random);
  },
};
