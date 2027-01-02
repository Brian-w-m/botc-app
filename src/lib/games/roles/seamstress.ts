import type { RoleDefinition } from "../role-definition";
import type { NightChoice, RoleHooks } from "./hooks";

export const seamstress: RoleDefinition = {
  id: "seamstress",
  name: "Seamstress",
  team: "Townsfolk",
  ability:
    "Once per game, at night, choose 2 players (not yourself): you learn if they are the same alignment.",
  wakesOnFirstNight: true,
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
    storytellerDecisions,
    services: { registersEvil, abilityWorks },
  }) {
    p.onceUsed = true;
    const [first, second] = targets;
    const spy = [first, second].find(
      (target) => (target.abilityRole ?? target.realRole) === "spy",
    );
    const spyRegistersEvil =
      spy &&
      storytellerDecisions?.playerInformation?.[p.id]?.spyRegistersGood !==
        undefined
        ? !storytellerDecisions.playerInformation[p.id].spyRegistersGood
        : undefined;
    const same = abilityWorks(p)
      ? registersEvil(
          first,
          random,
          first === spy ? spyRegistersEvil : undefined,
        ) ===
        registersEvil(
          second,
          random,
          second === spy ? spyRegistersEvil : undefined,
        )
      : (storytellerDecisions?.playerInformation?.[p.id]?.sameAlignment ??
        random() < 0.5);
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
