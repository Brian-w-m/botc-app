import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const librarian: RoleDefinition = {
  id: "librarian",
  name: "Librarian",
  team: "Townsfolk",
  ability:
    "At the start, learn two players; one is a named Outsider (or learn that none are in play).",
  first: true,
};

export const librarianHooks: RoleHooks = {
  shouldWake({ s, p }) {
    return (
      s.firstNight ||
      (p.realRole === "cannibal" &&
        s.cannibalRole === "librarian" &&
        !s.cannibalFirstInfoUsed)
    );
  },
  automaticNight({ s, p, random, storytellerDecisions, services }) {
    p.info.push(
      services.makeInfo(
        s,
        p,
        "librarian",
        random,
        storytellerDecisions?.playerInformation?.[p.id],
      ),
    );
    if (p.realRole === "cannibal") s.cannibalFirstInfoUsed = true;
  },
};
