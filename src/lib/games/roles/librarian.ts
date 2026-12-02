import type { RoleHooks } from "./hooks";

export const librarianHooks: RoleHooks = {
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
  },
};
