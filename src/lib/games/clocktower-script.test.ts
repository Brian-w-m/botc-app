import { expect, it } from "vitest";
import { createClocktowerScript } from "./clocktower-script";
import { troubleBrewing, troubleBrewingRoles, troubleBrewingSetupCounts } from "./trouble-brewing";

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
      first: ["washerwoman", "poisoner"],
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
  const initialSecret = initial.secretState as unknown as {
    current: { kind: string } | null;
    queue: Array<{ kind: string }>;
  };
  const washerwoman = views.find((view) => view?.role?.id === "washerwoman");
  expect(washerwoman?.information[0]).toMatch(/ is the (Fortune Teller|Monk)\.$/);
  expect([initialSecret.current?.kind, ...initialSecret.queue.map(({ kind }) => kind)]).toContain("fortune-teller");
  expect(views.find((view) => view?.role?.id === "poisoner")?.prompt).not.toBe("Night action: poisoner.");
});

it("assigns a requested development role to its player without changing setup counts", () => {
  const lineup = ["washerwoman", "fortune-teller", "monk", "poisoner", "imp"];
  const participants = lineup.map((_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const initial = troubleBrewing.createInitialState(participants, () => 0.4, {
    roleLineup: lineup,
    developmentRoleOverride: { playerId: "p0", roleId: "imp" },
  });
  const state = initial.secretState as { players: Array<{ id: string; realRole: string }> };
  expect(state.players.find(({ id }) => id === "p0")?.realRole).toBe("imp");
  expect(state.players.map(({ realRole }) => realRole).sort()).toEqual([...lineup].sort());
});

it("runs script-defined hooks and enforces filtered targets on the server", () => {
  const participants = Array.from({ length: 5 }, (_, index) => ({
    id: `p${index}`,
    displayName: `Player ${index}`,
    isHost: index === 0,
  }));
  const script = createClocktowerScript({
    id: "custom-hooks",
    name: "Custom Hooks",
    version: "1.0.0",
    minPlayers: 5,
    maxPlayers: 5,
    counts: { 5: [3, 0, 1, 1] },
    nightOrder: { first: ["listener", "courier"], other: [] },
    roles: [
      { id: "listener", name: "Listener", team: "Townsfolk", ability: "Wake after the first night." },
      { id: "courier", name: "Courier", team: "Townsfolk", ability: "Choose a player in an even-numbered seat." },
      { id: "sentry", name: "Sentry", team: "Townsfolk", ability: "" },
      { id: "rival", name: "Rival", team: "Minion", ability: "" },
      { id: "phantom", name: "Phantom", team: "Demon", ability: "" },
    ],
    roleHooks: {
      listener: {
        shouldWake: ({ s }) => !s.firstNight,
        automaticNight: ({ p }) => p.info.push("You woke."),
      },
      courier: {
        nightChoice: {
          label: "Visit ",
          allowSelf: false,
          canTarget: ({ target }) => Number(target.id.slice(1)) % 2 === 0,
          resolve: ({ p, targets: [target] }) => p.info.push(`Visited ${target.name}.`),
        },
      },
    },
  });
  const { ruleset } = script;
  const initial = ruleset.createInitialState(participants, () => 0.4);
  const viewFor = (id: string) => ruleset.projectPrivateState(initial.secretState, id);
  const courier = participants.find(({ id }) => viewFor(id)?.role?.id === "courier")!;
  const listener = participants.find(({ id }) => viewFor(id)?.role?.id === "listener")!;
  expect(viewFor(listener.id)?.information).not.toContain("You woke.");
  const actions = viewFor(courier.id)!.actions;
  expect(actions.length).toBeGreaterThan(0);
  const invalid = participants.find(({ id }) => id !== courier.id && Number(id.slice(1)) % 2 === 1)!;
  expect(actions.map(({ label }) => label)).not.toContain(`Visit ${invalid.displayName}`);
  expect(() =>
    ruleset.applyCommand(initial, courier, { type: "NIGHT_CHOOSE", targetPlayerId: invalid.id }, () => 0.4),
  ).toThrow("That player is not eligible for this action.");
  const transition = ruleset.applyCommand(initial, courier, actions[0].command, () => 0.4);
  expect(ruleset.projectPrivateState(transition.state.secretState, courier.id)?.information).toContain(
    actions[0].label.replace("Visit ", "Visited ") + ".",
  );
});
it("shows Cannibal inherited information without naming its ability", () => {
  const roles = [
    { id: "cannibal", name: "Cannibal", team: "Townsfolk" as const, ability: "" },
    { id: "imp", name: "Imp", team: "Demon" as const, ability: "" },
    ...[
      "Oracle",
      "Librarian",
      "Washerwoman",
      "Investigator",
      "Empath",
      "Chambermaid",
      "Fortune Teller",
      "Seamstress",
      "Noble",
      "Undertaker",
      "Ravenkeeper",
      "Godfather",
      "Grandmother",
    ].map((name) => ({
      id: name.toLowerCase().replaceAll(" ", "-"),
      name,
      team: name === "Godfather" ? ("Minion" as const) : ("Townsfolk" as const),
      ability: "",
    })),
  ];
  const { ruleset } = createClocktowerScript({
    id: "cannibal-info-test",
    name: "Cannibal Info Test",
    version: "1.0.0",
    minPlayers: 2,
    maxPlayers: 2,
    roles,
    counts: { 2: [1, 0, 0, 1] },
    nightOrder: { first: [], other: [] },
  });
  const initial = ruleset.createInitialState(
    [
      { id: "self", displayName: "Me", isHost: true },
      { id: "demon", displayName: "Demon", isHost: false },
    ],
    () => 0.4,
    { roleLineup: ["cannibal", "imp"] },
  );
  const secret = initial.secretState as {
    players: Array<{ id: string; realRole: string; info: string[] }>;
  };
  const cannibal = secret.players.find(({ realRole }) => realRole === "cannibal")!;
  cannibal.info = [
    "Oracle (Night 2): 2 dead players are evil.",
    "One of Alice or Bob is the Butler.",
    "You sense 2 neighboring evil pairs.",
    "Empath (Night 2): 1.",
    "Chambermaid (Night 2): 2.",
    "Fortune Teller (Night 2): yes.",
    "Seamstress (Night 2): same alignment.",
    "Seamstress (Night 3): different alignment.",
    "Noble: exactly one of Alice, Bob, Carol is evil.",
    "Undertaker (Night 2): the executed player was the Butler.",
    "Ravenkeeper: Alice is the Butler.",
    "Outsiders in play: Butler, Tinker.",
    "No Outsiders are in play.",
    "Your grandchild is Alice, the Chambermaid.",
  ];

  expect(ruleset.projectPrivateState(initial.secretState, cannibal.id)?.information).toEqual([
    "Your information (Night 2): 2.",
    "Your information: Alice, Bob, Butler.",
    "Your information: 2.",
    "Your information (Night 2): 1.",
    "Your information (Night 2): 2.",
    "Your information (Night 2): yes.",
    "Your information (Night 2): yes.",
    "Your information (Night 3): no.",
    "Your information: Alice, Bob, Carol, 1.",
    "Your information (Night 2): Butler.",
    "Your information: Alice, Butler.",
    "Your information: Butler, Tinker.",
    "Your information: 0.",
    "Your information: Alice, Chambermaid.",
  ]);
});
