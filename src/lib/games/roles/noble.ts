import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const noble: RoleDefinition = {
  id: "noble",
  name: "Noble",
  team: "Townsfolk",
  ability: "You start knowing 3 players, 1 and only 1 of which is evil.",
  first: true,
};

export const nobleHooks: RoleHooks = {
  shouldWake({ s, p }) {
    return (
      s.firstNight ||
      (p.realRole === "cannibal" &&
        s.cannibalRole === "noble" &&
        !s.cannibalFirstInfoUsed)
    );
  },
  automaticNight({
    s,
    p,
    random,
    services: { registersEvil, pick, abilityWorks },
  }) {
    const candidates = s.players.filter(({ id }) => id !== p.id);
    const triples: (typeof candidates)[] = [];
    for (let i = 0; i < candidates.length; i++)
      for (let j = i + 1; j < candidates.length; j++)
        for (let k = j + 1; k < candidates.length; k++)
          triples.push([candidates[i], candidates[j], candidates[k]]);
    const accurate = triples.filter(
      (triple) =>
        triple.filter((player) => registersEvil(player, random)).length === 1,
    );
    const selected = pick(
      !abilityWorks(p) ? triples : accurate.length ? accurate : triples,
      random,
    );
    p.info.push(
      `Noble: exactly one of ${selected.map(({ name }) => name).join(", ")} is evil.`,
    );
    if (p.realRole === "cannibal") s.cannibalFirstInfoUsed = true;
  },
};
