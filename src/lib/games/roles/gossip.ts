import { alignmentOf } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const gossip: RoleDefinition = {
  id: "gossip",
  name: "Gossip",
  team: "Townsfolk",
  ability:
    "Each day, you may make a public statement. Tonight, if it was true, a player dies.",
};

export const gossipHooks: RoleHooks = {
  publicClaim: {
    options: (roles) => [
      { id: "alignment:good", label: "good" },
      { id: "alignment:evil", label: "evil" },
      ...roles.map(({ id, name }) => ({ id, label: `the ${name}` })),
    ],
    resolve({ p, target, statement, storytellerDecisions }) {
      p.gossipWasTrue =
        storytellerDecisions?.gossipStatementTruth ??
        (statement.startsWith("alignment:")
          ? statement === `alignment:${alignmentOf(target).toLowerCase()}`
          : statement === target.realRole);
    },
  },
  beforeNightChoice({ s, p, random, storytellerDecisions, services }) {
    const wasTrue = p.gossipWasTrue;
    delete p.gossipWasTrue;
    if (!wasTrue || !services.abilityWorks(p)) return;
    const candidates = services
      .alive(s)
      .filter(
        (target) =>
          !services.isProtectedFromDeath(
            s,
            target,
            "gossip",
            random,
            storytellerDecisions,
          ),
      );
    const victim =
      candidates.find(
        ({ id }) => id === storytellerDecisions?.gossipVictimId,
      ) ?? (candidates.length ? services.pick(candidates, random) : undefined);
    if (victim)
      services.kill(s, victim, "gossip", random, storytellerDecisions);
  },
};
