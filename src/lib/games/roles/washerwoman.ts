import type { RoleHooks } from "./hooks";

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
