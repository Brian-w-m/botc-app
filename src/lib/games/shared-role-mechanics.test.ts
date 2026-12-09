import { describe, expect, it } from "vitest";
import {
  sharedAbilityWorks,
  sharedEvilRegistrationChoices,
  sharedFortuneTellerResult,
  sharedMayorWinsAtThree,
  sharedProtectedFromDemon,
  sharedRegistersAs,
  sharedRegistersAsEvil,
  sharedSaintWinsEvilOnExecution,
  sharedSlayerTargetIsDemon,
} from "@/lib/games/shared-role-mechanics";
import { sharedRoleDefinition } from "@/lib/games/shared-role-definitions";
import { troubleBrewingRoles } from "@/lib/games/trouble-brewing";
import { madnessBrewingRoles } from "@/lib/games/madness-brewing";

const player = (
  id: string,
  realRole: string,
  team: string,
  overrides: Partial<{
    alive: boolean;
    poisoned: boolean;
  }> = {},
) => ({ id, realRole, team, alive: overrides.alive ?? true, poisoned: overrides.poisoned ?? false });

describe("shared role mechanics", () => {
  it("uses script-provided impairment roles and poisoning consistently", () => {
    expect(sharedAbilityWorks(player("a", "drunk", "Outsider"))).toBe(false);
    expect(sharedAbilityWorks(player("a", "marionette", "Minion"), ["drunk", "marionette"])).toBe(false);
    expect(sharedAbilityWorks(player("a", "empath", "Townsfolk", { poisoned: true }))).toBe(false);
    expect(sharedAbilityWorks(player("a", "empath", "Townsfolk"))).toBe(true);
  });

  it("shares Recluse and Spy registration with poisoning suppressing registration", () => {
    const recluse = player("r", "recluse", "Outsider");
    const spy = player("s", "spy", "Minion");
    expect(sharedRegistersAs(recluse, "Demon", () => 0.1)).toBe(true);
    expect(sharedRegistersAs(spy, "Townsfolk", () => 0.1)).toBe(true);
    expect(sharedRegistersAs(spy, "Townsfolk", () => 0.74)).toBe(true);
    expect(sharedRegistersAs(spy, "Townsfolk", () => 0.75)).toBe(false);
    expect(sharedRegistersAs(spy, "Minion", () => 0.74)).toBe(false);
    expect(sharedRegistersAs(spy, "Minion", () => 0.75)).toBe(true);
    expect(sharedRegistersAsEvil(spy, () => 0.74)).toBe(false);
    expect(sharedRegistersAsEvil(spy, () => 0.75)).toBe(true);
    expect(sharedRegistersAs({ ...spy, poisoned: true }, "Townsfolk", () => 0.1)).toBe(false);
    expect(sharedRegistersAsEvil(recluse, () => 0.1)).toBe(true);
    expect(sharedRegistersAsEvil({ ...recluse, poisoned: true }, () => 0.1)).toBe(false);
  });

  it("shares Soldier and Monk protection while allowing script-specific gained abilities", () => {
    const soldier = player("soldier", "soldier", "Townsfolk");
    const monk = player("monk", "monk", "Townsfolk");
    const target = player("target", "empath", "Townsfolk");
    expect(sharedProtectedFromDemon(soldier, [soldier], {})).toBe(true);
    expect(sharedProtectedFromDemon({ ...soldier, poisoned: true }, [soldier], {})).toBe(false);
    expect(sharedProtectedFromDemon(target, [monk, target], { monk: ["target"] })).toBe(true);
    expect(sharedProtectedFromDemon(target, [{ ...monk, poisoned: true }, target], { monk: ["target"] })).toBe(false);
    const cannibal = player("c", "cannibal", "Townsfolk");
    expect(sharedProtectedFromDemon(cannibal, [cannibal], {}, (candidate) => candidate.id === "c")).toBe(true);
  });

  it("finds registration choices that create an attainable Empath or Chef count", () => {
    const good = player("good", "empath", "Townsfolk");
    const spy = player("spy", "spy", "Minion");
    const demon = player("demon", "imp", "Demon");
    expect(
      sharedEvilRegistrationChoices({
        players: [good, spy, demon],
        ring: [good, spy, demon],
        neighbors: [spy, demon],
        kind: "empath",
        desiredCount: 1,
      }),
    ).toEqual({ spy: false });
  });

  it("provides one shared role catalog with script-specific wording", () => {
    const sharedIds = [
      "librarian",
      "empath",
      "fortune-teller",
      "monk",
      "slayer",
      "soldier",
      "ravenkeeper",
      "mayor",
      "drunk",
      "recluse",
      "saint",
      "baron",
      "poisoner",
      "spy",
      "imp",
    ] as const;
    for (const id of sharedIds) {
      const trouble = sharedRoleDefinition(id, "trouble-brewing");
      const madness = sharedRoleDefinition(id, "madness-brewing");
      expect(troubleBrewingRoles.find((role) => role.id === id)).toEqual(trouble);
      expect(madnessBrewingRoles.find((role) => role.id === id)).toEqual(madness);
      expect(madness).toMatchObject({ id, name: trouble.name, team: trouble.team });
      expect(madness.ability.length).toBeGreaterThan(0);
    }
    expect(sharedRoleDefinition("fortune-teller", "madness-brewing").ability).toContain(
      "One good player (the Red Herring) registers as a Demon to you.",
    );
  });

  it("resolves shared Fortune Teller, Slayer, Mayor, and Saint rules through the common handlers", () => {
    const demon = player("d", "imp", "Demon");
    const good = player("g", "empath", "Townsfolk");
    const recluse = player("r", "recluse", "Outsider");
    expect(
      sharedFortuneTellerResult({ targets: [demon, good], demonRoleIds: ["imp"], impaired: false, random: () => 0 }),
    ).toBe(true);
    expect(
      sharedFortuneTellerResult({
        targets: [good],
        demonRoleIds: ["imp"],
        impaired: false,
        goodMayRegisterAsDemon: true,
        random: () => 0,
      }),
    ).toBe(true);
    expect(
      sharedSlayerTargetIsDemon({ target: demon, demonRoleIds: ["imp"], slayerAbilityWorks: true, random: () => 0 }),
    ).toBe(true);
    expect(
      sharedSlayerTargetIsDemon({
        target: recluse,
        demonRoleIds: ["imp"],
        slayerAbilityWorks: true,
        recluseAsDemon: false,
        random: () => 0,
      }),
    ).toBe(false);
    expect(
      sharedMayorWinsAtThree({ players: [player("m", "mayor", "Townsfolk"), demon, good], executedToday: false }),
    ).toBe(true);
    expect(sharedSaintWinsEvilOnExecution(player("s", "saint", "Outsider"), "execution")).toBe(true);
  });
});
