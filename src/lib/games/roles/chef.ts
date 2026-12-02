import type { RoleHooks } from "./hooks";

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
