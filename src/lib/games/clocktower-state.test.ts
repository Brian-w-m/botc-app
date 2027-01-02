import { describe, expect, it } from "vitest";
import { abilityWorks, isAbilityImpaired } from "@/lib/games/clocktower-state";

describe("Clocktower ability impairment", () => {
  it.each([
    ["the Drunk character", { realRole: "drunk" }],
    ["ordinary poison", { poisoned: true }],
    ["Pukka poison", { pukkaPoisoned: true }],
    ["temporary drunkenness", { drunkThroughDay: 2 }],
  ])("uses the shared impairment rule for %s", (_label, override) => {
    const player = {
      realRole: "empath",
      poisoned: false,
      ...override,
    };
    expect(isAbilityImpaired(player)).toBe(true);
    expect(abilityWorks(player as Parameters<typeof abilityWorks>[0])).toBe(false);
  });

  it("leaves a healthy character's ability working", () => {
    const player = { realRole: "empath", poisoned: false };
    expect(isAbilityImpaired(player)).toBe(false);
    expect(abilityWorks(player as Parameters<typeof abilityWorks>[0])).toBe(true);
  });
});
