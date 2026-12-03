import { alignmentOf, makeDrunkThroughNextDay } from "../clocktower-state";
import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const goon: RoleDefinition = {
  id: "goon",
  name: "Goon",
  team: "Outsider",
  ability:
    "The first player to select you with an ability each night becomes drunk until dusk. Your alignment becomes theirs.",
};

export const goonHooks: RoleHooks = {
  onChosenAtNight({ s, p, actor, services }) {
    if (!p.alive || p.goonTriggeredTonight || !services.abilityWorks(p)) return;
    p.goonTriggeredTonight = true;
    makeDrunkThroughNextDay(s, actor);
    const nextAlignment = alignmentOf(actor);
    if (alignmentOf(p) !== nextAlignment) {
      p.alignment = nextAlignment;
      p.info.push(`Night ${s.day + 1}: you are now ${nextAlignment}.`);
    }
  },
};
