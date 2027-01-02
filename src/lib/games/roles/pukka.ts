import { refreshPukkaPoison } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const pukka: RoleDefinition = {
  id: "pukka",
  name: "Pukka",
  team: "Demon",
  ability:
    "Each night, choose a player: they are poisoned. The previously poisoned player dies then becomes healthy.",
};

const resolvePreviousVictim: NonNullable<RoleHooks["onNightWakeBlocked"]> = ({
  s,
  p,
  random,
  storytellerDecisions,
  services,
}) => {
  const victim = s.players.find(({ id }) => id === p.pukkaVictimId);
  if (victim) services.kill(s, victim, "demon", random, storytellerDecisions);
  delete p.pukkaVictimId;
};

export const pukkaHooks: RoleHooks = {
  onDeath({ s }) {
    refreshPukkaPoison(s);
  },
  onNightWakeBlocked(context) {
    if (context.services.abilityWorks(context.p))
      resolvePreviousVictim(context);
  },
  nightChoice: {
    label: "Poison ",
    allowSelf: true,
    resolve(context) {
      const {
        p,
        targets: [target],
        services,
      } = context;
      if (!services.abilityWorks(p)) return;
      // Both targets are poisoned while resolving the previous target's death.
      target.pukkaPoisoned = true;
      resolvePreviousVictim(context);
      p.pukkaVictimId = target.id;
    },
  },
};
