import { expect, it } from "vitest";
import { installedRulesets } from "./installed-rulesets";

it("exposes readable script names", () => {
  expect(installedRulesets.map((ruleset) => ruleset.name)).toEqual([
    "Trouble Brewing",
    "Bad Moon Rising",
    "Madness Brewing",
  ]);
});
