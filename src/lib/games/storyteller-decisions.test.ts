import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  chooseStorytellerInformationDecisions,
  chooseStorytellerNightDecision,
  chooseStorytellerSetupDecisions,
} from "@/lib/games/storyteller-decisions";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Gemini Storyteller decisions", () => {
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
    expect(input).not.toContain("player-2");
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
});
