import { alignmentOf } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const grandmother: RoleDefinition = {
  id: "grandmother",
  name: "Grandmother",
  team: "Townsfolk",
  first: true,
  ability:
    "On the first night, learn a good player and their role. If the Demon kills that player, you die too.",
};

export const grandmotherHooks: RoleHooks = {
  automaticNight({ s, p, random, services }) {
    const good = (team: string) => team === "Townsfolk" || team === "Outsider";
    const others = s.players.filter((player) => player.id !== p.id);
    const candidates = others.filter(
      (player) => player.alive && alignmentOf(player) === "Good",
    );
    if (!candidates.length) return;
    const child = services.pick(candidates, random);
    p.grandchildId = child.id;
    if (services.abilityWorks(p)) {
      p.info.push(
        `Your grandchild is ${child.name}, the ${services.roleMap[child.realRole].name}.`,
      );
    } else {
      const shownPlayer = services.pick(others, random);
      const role = services.pick(
        services.roles.filter(({ team }) => good(team)),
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
