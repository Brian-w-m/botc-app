import { afterEach, describe, expect, it, vi } from "vitest";
import { createSeededRandom } from "@/lib/games/random-core";
import { troubleBrewing } from "@/lib/games/trouble-brewing";

vi.mock("server-only", () => ({}));

import { selectStorytellerLineup } from "@/lib/games/storyteller-setup";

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
      )
      .mockImplementationOnce(async (_input, init) => {
        const requestBody = JSON.parse(String(init?.body)) as {
          contents: Array<{ parts: Array<{ text: string }> }>;
        };
        const prompt = requestBody.contents[0].parts[0].text;
        expect(prompt).toContain('"effectiveSetup"');
        expect(prompt).toContain("a Godfather with zero Outsiders has no Outsider-death revenge trigger");
        const candidateCount = prompt.match(/"candidateIndex":\d+/g)?.length ?? 1;
        const reviewScores = Array.from({ length: candidateCount }, (_, candidateIndex) => ({
          candidateIndex,
          goodAdvantage: 50,
        }));
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ scores: reviewScores }) }] } }],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      });
    vi.stubGlobal("fetch", fetchMock);

    const selection = await selectStorytellerLineup({
      ruleset: troubleBrewing,
      playerCount: 5,
      random: createSeededRandom("gemini-retry-test"),
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(selection.source).toBe("gemini");
    expect(selection.balanceReviewSucceeded).toBe(true);
    expect(troubleBrewing.storytellerAI!.isValidLineup(5, selection.roleLineup)).toBe(true);
  });
});
