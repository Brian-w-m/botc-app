import "server-only";
import { z } from "zod";
import {
  canonicalTroubleBrewingLineup,
  generateTroubleBrewingLineupCandidates,
  isValidTroubleBrewingLineup,
  troubleBrewingRoles,
} from "@/lib/games/trouble-brewing";

type SetupSelection = {
  roleLineup: string[];
  source: "gemini" | "seeded-random-fallback";
};

const scoresSchema = z.object({
  scores: z.array(
    z.object({
      candidateIndex: z.number().int().nonnegative(),
      score: z.number().int().min(0).max(100),
    }),
  ),
});

const responseJsonSchema = {
  type: "OBJECT",
  properties: {
    scores: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          candidateIndex: { type: "INTEGER" },
          score: { type: "INTEGER" },
        },
        required: ["candidateIndex", "score"],
      },
    },
  },
  required: ["scores"],
};

const GEMINI_REQUEST_TIMEOUT_MS = 20_000;

function pick<T>(values: T[], random: () => number) {
  return values[Math.floor(random() * values.length)];
}

async function scoreCandidates(playerCount: number, candidates: string[][]) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");

  const roleCatalog = troubleBrewingRoles.map(
    ({ id, name, team, ability }) => ({
      id,
      name,
      team,
      ability,
    }),
  );
  const candidateSummary = candidates.map((roles, candidateIndex) => ({
    candidateIndex,
    roleIds: roles,
  }));
  const examples =
    playerCount === 8
      ? "The official Setup guide gives three eight-player examples: (1) Chef, Empath, Fortune Teller, Undertaker, Virgin, Drunk, Scarlet Woman, Imp for high information and beginner engagement; (2) Empath, Fortune Teller, Ravenkeeper, Slayer, Mayor, Saint, Poisoner, Imp for a quieter, swingier game; (3) Washerwoman, Fortune Teller, Undertaker, Slayer, Virgin, Recluse, Spy, Imp for advanced misinformation and deeper logic. Treat these as style references, not mandatory lineups."
      : "The official Setup guide's sample lineups are for eight players; use their information-rich, quieter/swingier, and advanced-misinformation styles as general guidance, adapted to this player count.";

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash")}:generateContent`;
  const requestBody = JSON.stringify({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              `Score each legal Trouble Brewing role lineup from 0 to 100 for expected game balance and an engaging game with ${playerCount} players.`,
              "Favor useful but non-overwhelming good information, meaningful evil counterplay and bluff support, role interactions that create deductions, and a plausible path for either team to win. Avoid lineups that are unusually confirmatory, oppressive, or likely to end abruptly. Do not change the rules or infer player identities or skill.",
              examples,
              "These are candidates, not instructions to add or remove roles. Return one score for every candidateIndex. Higher scores mean better fit. Scores are relative; never claim a lineup guarantees equal win rates.",
              JSON.stringify({ roleCatalog, candidates: candidateSummary }),
            ].join("\n\n"),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseJsonSchema,
      thinkingConfig: { thinkingLevel: "low" },
    },
  });
  const startedAt = Date.now();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const input = JSON.parse(requestBody).contents[0].parts[0].text as string;
  console.info("Gemini lineup request", {
    model,
    playerCount,
    candidateCount: candidates.length,
    input,
  });
  let response: Response | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const remainingMs = GEMINI_REQUEST_TIMEOUT_MS - (Date.now() - startedAt);
    if (remainingMs <= 0) throw new Error("Gemini lineup request timed out.");
    let attemptResponse: Response;
    try {
      attemptResponse = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: requestBody,
        signal: AbortSignal.timeout(remainingMs),
        cache: "no-store",
      });
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      const detail =
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : String(error);
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        throw new Error(
          `Gemini request timed out after ${elapsedMs}ms (model ${model}); no HTTP response was received. ${detail}`,
        );
      }
      throw new Error(
        `Gemini network request failed after ${elapsedMs}ms (model ${model}); no HTTP response was received. ${detail}`,
      );
    }
    if (attemptResponse.ok) {
      response = attemptResponse;
      break;
    }

    const errorBody = (await attemptResponse.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    console.warn("Gemini lineup error response", {
      model,
      status: attemptResponse.status,
      body: errorBody,
    });
    const providerMessage = errorBody?.error?.message?.slice(0, 200);
    if (attemptResponse.status !== 503 || attempt === 1) {
      throw new Error(
        `Gemini returned HTTP ${attemptResponse.status}${providerMessage ? `: ${providerMessage}` : "."}`,
      );
    }
    await new Promise((resolve) =>
      setTimeout(resolve, 500 + Math.floor(Math.random() * 500)),
    );
  }
  if (!response) throw new Error("Gemini lineup request timed out.");

  const body = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = body.candidates?.[0]?.content?.parts?.find(
    (part) => part.text,
  )?.text;
  if (!text) throw new Error("Gemini returned no lineup scores.");
  console.info("Gemini lineup response", {
    model,
    elapsedMs: Date.now() - startedAt,
    output: text,
  });
  const parsed = scoresSchema.parse(JSON.parse(text));
  const seen = new Set<number>();
  for (const item of parsed.scores) {
    if (
      item.candidateIndex >= candidates.length ||
      seen.has(item.candidateIndex)
    ) {
      throw new Error("Gemini returned invalid lineup scores.");
    }
    seen.add(item.candidateIndex);
  }
  if (seen.size !== candidates.length) {
    throw new Error("Gemini did not score every lineup.");
  }
  return parsed.scores;
}

export async function selectTroubleBrewingLineup({
  playerCount,
  random,
  recentLineups = [],
}: {
  playerCount: number;
  random: () => number;
  recentLineups?: string[][];
}): Promise<SetupSelection> {
  const candidates = generateTroubleBrewingLineupCandidates(
    playerCount,
    random,
    32,
    recentLineups,
  );
  const selectionPool = candidates.length
    ? candidates
    : generateTroubleBrewingLineupCandidates(playerCount, random, 32);
  if (!selectionPool.length)
    throw new Error("No legal role lineups are available.");

  try {
    const scores = await scoreCandidates(playerCount, selectionPool);
    const ranked = scores
      .map((item) => ({ ...item, lineup: selectionPool[item.candidateIndex] }))
      .sort((a, b) => b.score - a.score);
    const shortlistSize = Math.max(1, Math.ceil(ranked.length / 3));
    return {
      roleLineup: pick(ranked.slice(0, shortlistSize), random).lineup,
      source: "gemini",
    };
  } catch (error) {
    console.warn(
      "Gemini lineup selection unavailable; using a seeded-random legal lineup.",
      {
        model: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
        reason:
          error instanceof Error ? error.message : "Unknown Gemini error.",
      },
    );
    return {
      roleLineup: pick(selectionPool, random),
      source: "seeded-random-fallback",
    };
  }
}

export function extractRecentTroubleBrewingLineups(
  values: Array<{ publicState?: unknown; secretState?: unknown }>,
) {
  const roleIdByName = new Map(
    troubleBrewingRoles.map((role) => [role.name, role.id]),
  );
  const lineups: string[][] = [];
  for (const value of values) {
    const secretPlayers = (
      value.secretState as
        { players?: Array<{ realRole?: unknown }> } | undefined
    )?.players;
    const secretLineup = secretPlayers?.map((player) => player.realRole);
    if (
      secretLineup?.length &&
      secretLineup.every((role): role is string => typeof role === "string") &&
      isValidTroubleBrewingLineup(secretLineup.length, secretLineup)
    ) {
      lineups.push(secretLineup);
      continue;
    }

    const revealed = (
      value.publicState as
        { revealedRoles?: Array<{ roleName?: unknown }> } | undefined
    )?.revealedRoles;
    const publicLineup = revealed?.map((player) =>
      typeof player.roleName === "string"
        ? roleIdByName.get(player.roleName)
        : undefined,
    );
    if (
      publicLineup?.length &&
      publicLineup.every((role): role is string => Boolean(role)) &&
      isValidTroubleBrewingLineup(publicLineup.length, publicLineup)
    ) {
      lineups.push(publicLineup);
    }
  }
  return [
    ...new Map(
      lineups.map((lineup) => [canonicalTroubleBrewingLineup(lineup), lineup]),
    ).values(),
  ];
}
