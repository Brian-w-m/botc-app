import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const chef: RoleDefinition = {
  id: "chef",
  name: "Chef",
  team: "Townsfolk",
  ability:
    "At the start, learn how many neighboring pairs of evil players there are.",
  first: true,
};

export const chefHooks: RoleHooks = {
  automaticNight({ s, p, random, storytellerDecisions, services }) {
    p.info.push(
      services.makeInfo(
        s,
        p,
        "chef",
        random,
        storytellerDecisions?.playerInformation?.[p.id],
      ),
    );
  },
};
