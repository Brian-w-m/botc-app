import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const investigator: RoleDefinition = {
  id: "investigator",
  name: "Investigator",
  team: "Townsfolk",
  ability: "At the start, learn two players; one is a named Minion.",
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
