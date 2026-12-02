import { expect, it } from "vitest";
import { createClocktowerScript } from "./clocktower-script";
import { troubleBrewingRoles, troubleBrewingSetupCounts } from "./trouble-brewing";

it("reuses roles with a script-specific roster and night order", () => {
  const lineup = ["washerwoman", "fortune-teller", "monk", "poisoner", "imp"];
  const script = createClocktowerScript({
    id: "test-script",
    version: "1.0.0",
    name: "Test Script",
    minPlayers: 5,
    maxPlayers: 5,
    counts: { 5: troubleBrewingSetupCounts[5] },
    roles: troubleBrewingRoles.filter((role) => lineup.includes(role.id)),
    nightOrder: {
      first: ["washerwoman", "fortune-teller", "poisoner"],
      other: ["monk", "imp", "fortune-teller", "poisoner"],
    },
  });
  expect(script.isValidLineup(5, lineup)).toBe(true);
  expect(script.isValidLineup(5, ["chef", ...lineup.slice(1)])).toBe(false);

  const participants = lineup.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = script.ruleset.createInitialState(participants, () => 0.4, { roleLineup: lineup });
  const views = participants.map(({ id }) => script.ruleset.projectPrivateState(initial.secretState, id));
  const washerwoman = views.find((view) => view?.role?.id === "washerwoman");
  expect(washerwoman?.information[0]).toMatch(/ is the (Fortune Teller|Monk)\.$/);
  expect(views.find((view) => view?.role?.id === "fortune-teller")?.prompt).toBe("Night action: fortune teller.");
  expect(views.find((view) => view?.role?.id === "poisoner")?.prompt).not.toBe("Night action: poisoner.");
});
