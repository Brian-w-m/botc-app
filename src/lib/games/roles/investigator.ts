import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const investigator: RoleDefinition = {
  id: "investigator",
  name: "Investigator",
  team: "Townsfolk",
  ability: "You start knowing that 1 of 2 players is a particular Minion.",
  first: true,
};

export const investigatorHooks: RoleHooks = {
  automaticNight({ s, p, random, storytellerDecisions, services }) {
    p.info.push(
      services.makeInfo(
        s,
        p,
        "investigator",
        random,
        storytellerDecisions?.playerInformation?.[p.id],
      ),
    );
  },
};
