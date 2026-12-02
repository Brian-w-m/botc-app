import { alignmentOf } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const moonchild: RoleDefinition = {
  id: "moonchild",
  name: "Moonchild",
  team: "Outsider",
  ability:
    "When your death is announced, publicly name a living player. If they were good when chosen, they may die tonight.",
};

export const moonchildHooks: RoleHooks = {
  actsWhileDead: true,
  onDeath({ p }) {
    p.moonchildPending = true;
  },
  dayChoice: {
    label: "Choose publicly: ",
    pending: ({ p }) => Boolean(p.moonchildPending),
    resolve({ s, p, target }) {
      delete p.moonchildPending;
      if (!target) return;
      const notice = `${p.name} chose ${target.name} as the Moonchild.`;
      s.notices.push(notice);
      (s.duskRoleNotices ??= []).push(notice);
      if (alignmentOf(target) === "Good") p.moonchildVictimId = target.id;
    },
  },
  beforeNightChoice({ s, p, random, storytellerDecisions, services }) {
    const victim = s.players.find(({ id }) => id === p.moonchildVictimId);
    delete p.moonchildVictimId;
    if (victim && services.abilityWorks(p))
      services.kill(s, victim, "moonchild", random, storytellerDecisions);
  },
};
