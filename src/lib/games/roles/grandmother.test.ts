import { expect, it } from "vitest";
import { grandmother, grandmotherHooks } from "./grandmother";
import type { RoleDefinition } from "../role-definition";

it("does not show the Grandmother role as false Grandmother information", () => {
  const p: {
    id: string;
    name: string;
    realRole: string;
    team: string;
    alive: boolean;
    poisoned: boolean;
    grandchildId?: string;
    info: string[];
  } = {
    id: "grandma",
    name: "Grandma",
    realRole: "grandmother",
    team: "Townsfolk",
    alive: true,
    poisoned: true,
    grandchildId: undefined,
    info: [],
  };
  const child = {
    id: "child",
    name: "Child",
    realRole: "washerwoman",
    team: "Townsfolk",
    alignment: "Good",
    alive: true,
  };
  const shownPlayer = {
    id: "shown",
    name: "Shown Player",
    realRole: "empath",
    team: "Townsfolk",
    alignment: "Good",
    alive: true,
  };
  const roles: RoleDefinition[] = [
    grandmother,
    { id: "washerwoman", name: "Washerwoman", team: "Townsfolk", ability: "" },
  ];
  const context = {
    s: { players: [p, child, shownPlayer] },
    p,
    random: () => 0,
    storytellerDecisions: {
      playerInformation: {
        grandma: {
          grandchildPlayerId: "child",
          firstTargetPlayerId: "shown",
          roleId: "grandmother",
        },
      },
    },
    services: {
      roles,
      roleMap: {},
      abilityWorks: () => false,
      pick: <T>(values: readonly T[]) => values[values.length - 1],
    },
  } as unknown as Parameters<NonNullable<typeof grandmotherHooks.automaticNight>>[0];

  grandmotherHooks.automaticNight?.(context);

  expect(p.grandchildId).toBe("child");
  expect(p.info[0]).toContain("Shown Player");
  expect(p.info[0]).toContain("Washerwoman");
  expect(p.info[0]).not.toContain("Grandmother");
});
