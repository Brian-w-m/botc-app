import { afterEach, describe, expect, it, vi } from "vitest";
import { createSeededRandom } from "@/lib/games/random-core";
import { isValidTroubleBrewingLineup } from "@/lib/games/trouble-brewing";

vi.mock("server-only", () => ({}));

import { selectTroubleBrewingLineup } from "@/lib/games/storyteller-setup";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Gemini opening lineup selection", () => {
  it("retries a temporary 503 once and accepts valid lineup scores", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "test-model");
    const scores = Array.from({ length: 32 }, (_, candidateIndex) => ({
      candidateIndex,
      score: candidateIndex,
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Service unavailable" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ scores }) }] } }],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const selection = await selectTroubleBrewingLineup({
      playerCount: 5,
      random: createSeededRandom("gemini-retry-test"),
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(selection.source).toBe("gemini");
    expect(isValidTroubleBrewingLineup(5, selection.roleLineup)).toBe(true);
  });
});
