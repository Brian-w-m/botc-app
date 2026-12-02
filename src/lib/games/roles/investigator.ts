import type { RoleHooks } from "./hooks";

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
