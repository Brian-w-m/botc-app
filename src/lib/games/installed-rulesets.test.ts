import { expect, it } from "vitest";
import { badMoonRisingRoles } from "./bad-moon-rising-roles";
import { installedRulesets } from "./installed-rulesets";
import { madnessBrewingRoles } from "./madness-brewing-roles";
import { createSeededRandom } from "./random-core";
import { troubleBrewingRoles } from "./trouble-brewing-roles";

it("exposes readable script names", () => {
  expect(installedRulesets.map((ruleset) => ruleset.name)).toEqual([
    "Trouble Brewing",
    "Bad Moon Rising",
    "Madness Brewing",
  ]);
});

it.each(installedRulesets)("exposes shared AI setup capabilities for $id", (ruleset) => {
  expect(ruleset.storytellerAI).toBeDefined();
  const candidates = ruleset.storytellerAI!.generateLineupCandidates(7, createSeededRandom(`ai-lineup:${ruleset.id}`));
  expect(candidates.length).toBeGreaterThan(0);
  expect(candidates.every((lineup) => ruleset.storytellerAI!.isValidLineup(7, lineup))).toBe(true);
});

it.each([
  ["Trouble Brewing", troubleBrewingRoles, ["fortune-teller", "monk", "ravenkeeper", "butler", "poisoner", "imp"]],
  [
    "Bad Moon Rising",
    badMoonRisingRoles,
    [
      "sailor",
      "chambermaid",
      "exorcist",
      "innkeeper",
      "gambler",
      "courtier",
      "professor",
      "lunatic",
      "godfather",
      "devils-advocate",
      "assassin",
      "zombuul",
      "pukka",
      "shabaloth",
      "po",
    ],
  ],
  [
    "Madness Brewing",
    madnessBrewingRoles,
    [
      "fortune-teller",
      "monk",
      "seamstress",
      "ravenkeeper",
      "cannibal",
      "lunatic",
      "poisoner",
      "fang-gu",
      "imp",
      "vigormortis",
    ],
  ],
] as const)("says which %s roles may act at night, whatever the real role", (name, roles, expected) => {
  const ruleset = installedRulesets.find((entry) => entry.name === name)!;
  const participants = Array.from({ length: 7 }, (_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const roleLineup =
    name === "Madness Brewing" ? ["noble", "empath", "monk", "oracle", "seamstress", "poisoner", "imp"] : undefined;
  const { secretState } = ruleset.createInitialState(participants, createSeededRandom("night"), { roleLineup });
  const mayAct = (role: string, realRole: string) => {
    const secret = structuredClone(secretState) as unknown as {
      players: Array<{ id: string; role: string; realRole: string }>;
    };
    Object.assign(secret.players[0], { role, realRole });
    return ruleset.projectPrivateState(secret as never, secret.players[0].id)?.mayActAtNight;
  };
  const ids = roles.map(({ id }) => id);

  expect(ids.filter((id) => mayAct(id, id))).toEqual(expected);
  expect(ids.filter((id) => mayAct(id, "drunk"))).toEqual(expected);
});
