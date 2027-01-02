import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  chooseGossipStatementTruth,
  chooseStorytellerInformationDecisions,
  chooseStorytellerNightDecision,
  chooseStorytellerOutcomeDecisions,
  chooseStorytellerSetupDecisions,
} from "@/lib/games/storyteller-decisions";
import { madnessBrewingRoles } from "@/lib/games/madness-brewing";
import { badMoonRisingRoles } from "@/lib/games/bad-moon-rising";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Gemini Storyteller decisions", () => {
  it("recognizes temporary drunkenness when choosing an impaired Fortune Teller result", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisionType: "fortune_teller",
                      selectedOption: "yes",
                      roleId: "",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerNightDecision({
      actorId: "fortune-teller",
      command: {
        type: "NIGHT_CHOOSE",
        targetPlayerId: "first",
        secondTargetPlayerId: "second",
      },
      secretState: {
        phase: "night",
        order: ["fortune-teller", "first", "second"],
        current: { playerId: "fortune-teller", kind: "fortune-teller" },
        players: [
          {
            id: "fortune-teller",
            role: "fortune-teller",
            realRole: "fortune-teller",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
            drunkThroughDay: 2,
          },
          { id: "first", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
          {
            id: "second",
            role: "washerwoman",
            realRole: "washerwoman",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
        ],
      },
    });

    expect(result).toEqual({ fortuneTellerResult: true });
  });

  it("chooses all eligible close-of-day outcomes and validates their targets", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        { type: "pacifist", selectedOption: "save" },
                        { type: "tinker", selectedOption: "never" },
                        { type: "gossip", selectedOption: "seat-4" },
                        { type: "shabaloth", selectedOption: "seat-5" },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await chooseStorytellerOutcomeDecisions({
      actorId: "host",
      command: { type: "CLOSE_NOMINATIONS" },
      secretState: {
        phase: "day",
        order: ["host", "pacifist", "tinker", "gossip", "victim", "old-victim", "shabaloth"],
        executionBlock: "victim",
        previousNightPicks: { shabaloth: ["old-victim"] },
        players: [
          { id: "host", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
          { id: "pacifist", role: "pacifist", realRole: "pacifist", team: "Townsfolk", alive: true, poisoned: false },
          { id: "tinker", role: "tinker", realRole: "tinker", team: "Outsider", alive: true, poisoned: false },
          {
            id: "gossip",
            role: "gossip",
            realRole: "gossip",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
            gossipWasTrue: true,
          },
          {
            id: "victim",
            role: "washerwoman",
            realRole: "washerwoman",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
          { id: "shabaloth", role: "shabaloth", realRole: "shabaloth", team: "Demon", alive: true, poisoned: false },
          { id: "old-victim", role: "chef", realRole: "chef", team: "Townsfolk", alive: false, poisoned: false },
        ],
      },
    });
    expect(result).toMatchObject({
      pacifistSavesExecution: true,
      tinkerDies: "never",
      gossipVictimId: "victim",
      shabalothRegurgitatePlayerId: "old-victim",
    });
  });

  it("chooses a legal false count for an impaired interactive role", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          playerSeat: 0,
                          kind: "chambermaid",
                          count: 2,
                          firstTargetSeat: -1,
                          secondTargetSeat: -1,
                          thirdTargetSeat: -1,
                          grandchildSeat: -1,
                          roleId: "",
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await chooseStorytellerInformationDecisions({
      actorId: "chambermaid",
      command: { type: "NIGHT_CHOOSE", targetPlayerId: "other-a", secondTargetPlayerId: "other-b" },
      secretState: {
        phase: "night",
        order: ["chambermaid", "other-a", "other-b"],
        current: { playerId: "chambermaid", kind: "chambermaid" },
        players: [
          {
            id: "chambermaid",
            role: "chambermaid",
            realRole: "chambermaid",
            team: "Townsfolk",
            alive: true,
            poisoned: true,
          },
          {
            id: "other-a",
            role: "washerwoman",
            realRole: "washerwoman",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
          { id: "other-b", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
        ],
      },
    });
    expect(result).toEqual({ playerInformation: { chambermaid: { count: 2 } } });
  });

  it("accepts AI-selected false information for a poisoned Grandmother", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          playerSeat: 0,
                          kind: "grandmother",
                          count: -1,
                          firstTargetSeat: 2,
                          secondTargetSeat: -1,
                          thirdTargetSeat: -1,
                          grandchildSeat: 1,
                          roleId: "innkeeper",
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerInformationDecisions({
      actorId: "grandmother",
      command: { type: "NIGHT_CHOOSE" },
      roles: badMoonRisingRoles,
      includeOpening: true,
      secretState: {
        firstNight: true,
        order: ["grandmother", "real-grandchild", "shown-player"],
        players: [
          {
            id: "grandmother",
            role: "grandmother",
            realRole: "grandmother",
            team: "Townsfolk",
            alive: true,
            poisoned: true,
            info: ["Your grandchild is Real, the Gambler."],
          },
          {
            id: "real-grandchild",
            role: "gambler",
            realRole: "gambler",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
          {
            id: "shown-player",
            role: "sailor",
            realRole: "sailor",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
        ],
      },
    });

    const promptText = JSON.parse(fetchMock.mock.calls[0][1].body as string).contents[0].parts[0].text as string;
    const promptContext = JSON.parse(promptText.slice(promptText.lastIndexOf("\n\n") + 2));
    expect(result).toEqual({
      playerInformation: {
        grandmother: {
          grandchildPlayerId: "real-grandchild",
          firstTargetPlayerId: "shown-player",
          roleId: "innkeeper",
        },
      },
    });
    expect(promptText).toContain("never choose the Grandmother role");
    expect(promptContext.decisions[0].legalRoleIds).not.toContain("grandmother");
  });

  it("sends a Gossip statement, authoritative state, and game history for adjudication", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"isTrue":true}' }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await chooseGossipStatementTruth({
      statement: "Alice is the Imp.",
      secretState: {
        day: 2,
        phase: "day",
        order: ["p1"],
        notices: ["Alice was executed."],
        players: [
          { id: "p1", name: "Alice", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
        ],
      },
    });
    const prompt = JSON.parse(fetchMock.mock.calls[0][1].body as string).contents[0].parts[0].text as string;
    expect(result).toEqual({ gossipStatementTruth: true });
    expect(prompt).toContain("seat-0 is the Imp.");
    expect(prompt).toContain("seat-0 was executed.");
    expect(prompt).not.toContain("Alice");
    expect(prompt).toContain('"actualRole":"imp"');
  });

  it("selects a legal Mayor redirection using anonymized game state", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisionType: "mayor_redirect",
                      selectedOption: "seat-2",
                      roleId: "",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerNightDecision({
      actorId: "player-0",
      command: { type: "NIGHT_CHOOSE", targetPlayerId: "player-1" },
      secretState: {
        day: 2,
        phase: "night",
        firstNight: false,
        order: ["player-0", "player-1", "player-2", "player-3"],
        current: { playerId: "player-0", kind: "imp" },
        players: [
          { id: "player-0", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
          { id: "player-1", role: "mayor", realRole: "mayor", team: "Townsfolk", alive: true, poisoned: false },
          { id: "player-2", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
          { id: "player-3", role: "poisoner", realRole: "poisoner", team: "Minion", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({ mayorRedirectTargetId: "player-2" });
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    const input = request.contents[0].parts[0].text as string;
    expect(input).toContain("seat-2");
    expect(input).toContain("never choose a Demon as the redirected target");
    expect(input).not.toContain("player-2");
  });

  it("chooses the Spy's registration for a Seamstress check", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisionType: "spy_seamstress",
                      selectedOption: "good",
                      roleId: "",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerNightDecision({
      actorId: "seamstress",
      command: {
        type: "NIGHT_CHOOSE",
        targetPlayerId: "spy",
        secondTargetPlayerId: "town",
      },
      secretState: {
        order: ["seamstress", "spy", "town"],
        current: { playerId: "seamstress", kind: "seamstress" },
        players: [
          {
            id: "seamstress",
            role: "seamstress",
            realRole: "seamstress",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
            onceUsed: false,
          },
          { id: "spy", role: "spy", realRole: "spy", team: "Minion", alive: true, poisoned: false },
          { id: "town", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({
      playerInformation: { seamstress: { spyRegistersGood: true } },
    });
  });

  it("selects a legal false count for an impaired Empath due to wake next", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          playerSeat: 1,
                          kind: "empath",
                          count: 2,
                          firstTargetSeat: -1,
                          secondTargetSeat: -1,
                          roleId: "",
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerInformationDecisions({
      actorId: "player-0",
      command: { type: "NIGHT_CHOOSE", targetPlayerId: "player-3" },
      secretState: {
        day: 2,
        phase: "night",
        firstNight: false,
        order: ["player-0", "player-1", "player-2", "player-3"],
        current: { playerId: "player-0", kind: "imp" },
        queue: [{ playerId: "player-1", kind: "empath" }],
        players: [
          { id: "player-0", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
          { id: "player-1", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: true },
          { id: "player-2", role: "poisoner", realRole: "poisoner", team: "Minion", alive: true, poisoned: false },
          { id: "player-3", role: "saint", realRole: "saint", team: "Outsider", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({ playerInformation: { "player-1": { count: 2 } } });
  });

  it("uses Gemini's Spy registration for an upcoming Oracle check", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          playerSeat: 1,
                          kind: "oracle",
                          count: -1,
                          firstTargetSeat: -1,
                          secondTargetSeat: -1,
                          roleId: "",
                          spyRegistersGood: true,
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerInformationDecisions({
      actorId: "imp",
      command: { type: "NIGHT_CHOOSE", targetPlayerId: "town" },
      roles: madnessBrewingRoles,
      secretState: {
        order: ["imp", "oracle", "spy"],
        current: { playerId: "imp", kind: "imp" },
        queue: [{ playerId: "oracle", kind: "oracle" }],
        players: [
          { id: "imp", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
          { id: "oracle", role: "oracle", realRole: "oracle", team: "Townsfolk", alive: true, poisoned: false },
          { id: "spy", role: "spy", realRole: "spy", team: "Minion", alive: false, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({
      playerInformation: { oracle: { spyRegistersGood: true } },
    });
  });

  it("keeps Gemini's Spy registration compatible with a Chef count", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decisions: [
                        {
                          playerSeat: 2,
                          kind: "chef",
                          count: 0,
                          firstTargetSeat: -1,
                          secondTargetSeat: -1,
                          roleId: "",
                          spyRegistersGood: true,
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerInformationDecisions({
      actorId: "imp",
      command: { type: "NIGHT_CHOOSE", targetPlayerId: "town" },
      secretState: {
        order: ["spy", "imp", "chef", "town"],
        current: { playerId: "imp", kind: "imp" },
        queue: [{ playerId: "chef", kind: "chef" }],
        players: [
          { id: "spy", role: "spy", realRole: "spy", team: "Minion", alive: true, poisoned: false },
          { id: "imp", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
          { id: "chef", role: "chef", realRole: "chef", team: "Townsfolk", alive: true, poisoned: false },
          { id: "town", role: "saint", realRole: "saint", team: "Outsider", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({
      playerInformation: {
        chef: { count: 0, spyRegistersGood: true },
      },
    });
  });

  it("selects legal Drunk, red herring, and Demon bluff setup choices", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      drunkBelievedRole: "librarian",
                      lunaticBelievedDemon: "",
                      marionetteBelievedRole: "",
                      redHerringSeat: 0,
                      demonBluffs: ["investigator", "monk", "soldier"],
                      initialInfoCount: -1,
                      initialInfoFirstTargetSeat: -1,
                      initialInfoSecondTargetSeat: -1,
                      initialInfoRoleId: "",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerSetupDecisions({
      secretState: {
        order: Array.from({ length: 8 }, (_, index) => `player-${index}`),
        players: [
          { id: "player-0", role: "chef", realRole: "chef", team: "Townsfolk", alive: true, poisoned: false },
          { id: "player-1", role: "empath", realRole: "empath", team: "Townsfolk", alive: true, poisoned: false },
          {
            id: "player-2",
            role: "fortune-teller",
            realRole: "fortune-teller",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
          {
            id: "player-3",
            role: "undertaker",
            realRole: "undertaker",
            team: "Townsfolk",
            alive: true,
            poisoned: false,
          },
          { id: "player-4", role: "virgin", realRole: "virgin", team: "Townsfolk", alive: true, poisoned: false },
          { id: "player-5", role: "chef", realRole: "drunk", team: "Outsider", alive: true, poisoned: false },
          {
            id: "player-6",
            role: "scarlet-woman",
            realRole: "scarlet-woman",
            team: "Minion",
            alive: true,
            poisoned: false,
          },
          { id: "player-7", role: "imp", realRole: "imp", team: "Demon", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toEqual({
      drunkBelievedRole: "librarian",
      redHerringPlayerId: "player-0",
      demonBluffs: ["investigator", "monk", "soldier"],
    });
  });

  it("chooses legal Lunatic and Marionette setup beliefs from another script", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      drunkBelievedRole: "",
                      lunaticBelievedDemon: "po",
                      marionetteBelievedRole: "chambermaid",
                      redHerringSeat: -1,
                      demonBluffs: ["innkeeper", "gambler", "courtier"],
                      initialInfoCount: -1,
                      initialInfoFirstTargetSeat: -1,
                      initialInfoSecondTargetSeat: -1,
                      initialInfoRoleId: "",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chooseStorytellerSetupDecisions({
      roles: badMoonRisingRoles,
      rulesetName: "Bad Moon Rising",
      secretState: {
        order: ["lunatic", "marionette", "po"],
        players: [
          { id: "lunatic", role: "po", realRole: "lunatic", team: "Outsider", alive: true, poisoned: false },
          {
            id: "marionette",
            role: "chambermaid",
            realRole: "marionette",
            team: "Minion",
            alive: true,
            poisoned: false,
          },
          { id: "po", role: "po", realRole: "po", team: "Demon", alive: true, poisoned: false },
        ],
      },
    });

    expect(result).toMatchObject({
      lunaticBelievedDemon: "po",
      marionetteBelievedRole: "chambermaid",
      demonBluffs: ["innkeeper", "gambler", "courtier"],
    });
  });
});
