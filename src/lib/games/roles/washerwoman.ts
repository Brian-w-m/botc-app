import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const washerwoman: RoleDefinition = {
  id: "washerwoman",
  name: "Washerwoman",
  team: "Townsfolk",
  ability: "You start knowing that 1 of 2 players is a particular Townsfolk.",
  first: true,
};

export const washerwomanHooks: RoleHooks = {
  automaticNight({ s, p, random, storytellerDecisions, services }) {
    p.info.push(
      services.makeInfo(
        s,
        p,
        "washerwoman",
        random,
        storytellerDecisions?.playerInformation?.[p.id],
      ),
    );
  },
};
