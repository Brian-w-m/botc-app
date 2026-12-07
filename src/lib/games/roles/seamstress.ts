import type { RoleDefinition } from "../role-definition";
import type { NightChoice, RoleHooks } from "./hooks";

export const seamstress: RoleDefinition = {
  id: "seamstress",
  name: "Seamstress",
  team: "Townsfolk",
  ability:
    "Once per game, at night, choose 2 players (not yourself): you learn if they are the same alignment.",
  once: true,
};

const seamstressNightChoice: NightChoice = {
  label: "Compare ",
  allowSelf: false,
  targetCount: 2,
  passLabel: "Save ability for later",
  resolve({
    s,
    p,
    targets,
    random,
    services: { registersEvil, abilityWorks },
  }) {
    p.onceUsed = true;
    const [first, second] = targets;
    const same = abilityWorks(p)
      ? registersEvil(first, random) === registersEvil(second, random)
      : random() < 0.5;
    p.info.push(
      `Seamstress (Night ${s.day + 1}): ${same ? "same" : "different"} alignment.`,
    );
  },
};

export const seamstressHooks: RoleHooks = {
  nightChoice: seamstressNightChoice,
  nightChoiceFor({ p }) {
    return p.onceUsed ? undefined : seamstressNightChoice;
  },
};
