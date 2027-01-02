import "server-only";
import { z } from "zod";
import {
  chooseBalancedLineup,
  chooseOppositeFavoredLineup,
  generateSingleRoleSwapCandidates,
} from "@/lib/games/lineup-selection";
import type { GameRuleset } from "@/domain/game/types";
import { fetchGeminiWithRetry } from "@/lib/games/gemini-request";

type SetupSelection = {
  roleLineup: string[];
  source: "gemini" | "seeded-random-fallback";
  balanceReviewSucceeded: boolean;
};

const scoresSchema = z.object({
  scores: z.array(
    z.object({
      candidateIndex: z.number().int().nonnegative(),
      score: z.number().int().min(0).max(100),
    }),
  ),
});
const favorSchema = z.object({
  scores: z.array(
    z.object({
      candidateIndex: z.number().int().nonnegative(),
      goodAdvantage: z.number().int().min(0).max(100),
    }),
  ),
});
type LineupScore = { candidateIndex: number; score: number };
type LineupFavor = { candidateIndex: number; goodAdvantage: number };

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
const favorResponseJsonSchema = {
  type: "OBJECT",
  properties: {
    scores: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          candidateIndex: { type: "INTEGER" },
          goodAdvantage: { type: "INTEGER" },
        },
        required: ["candidateIndex", "goodAdvantage"],
      },
    },
  },
  required: ["scores"],
};

const GEMINI_REQUEST_TIMEOUT_MS = 20_000;

async function scoreCandidates(
  playerCount: number,
  candidates: string[][],
  scriptName: string,
  roles: Array<{
    id: string;
    name: string;
    team: string;
    ability: string;
    outsiderAdjustment?: number | readonly number[];
  }>,
  setupCounts: Record<number, [number, number, number, number]>,
  purpose?: "initial",
  requestTimeoutMs?: number,
): Promise<LineupScore[]>;
async function scoreCandidates(
  playerCount: number,
  candidates: string[][],
  scriptName: string,
  roles: Array<{
    id: string;
    name: string;
    team: string;
    ability: string;
    outsiderAdjustment?: number | readonly number[];
  }>,
  setupCounts: Record<number, [number, number, number, number]>,
  purpose: "final-balance-review",
  requestTimeoutMs?: number,
): Promise<LineupFavor[]>;
async function scoreCandidates(
  playerCount: number,
  candidates: string[][],
  scriptName: string,
  roles: Array<{
    id: string;
    name: string;
    team: string;
    ability: string;
    outsiderAdjustment?: number | readonly number[];
  }>,
  setupCounts: Record<number, [number, number, number, number]>,
  purpose: "initial" | "final-balance-review" = "initial",
  requestTimeoutMs = GEMINI_REQUEST_TIMEOUT_MS,
): Promise<Array<LineupScore | LineupFavor>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");

  const roleCatalog = roles.map(
    ({ id, name, team, ability, outsiderAdjustment }) => ({
      id,
      name,
      team,
      ability,
      outsiderAdjustment,
    }),
  );
  const baseSetup = setupCounts[playerCount];
  if (!baseSetup)
    throw new Error(`No setup counts for ${playerCount} players.`);
  const baseSetupSummary = {
    townsfolk: baseSetup[0],
    outsiders: baseSetup[1],
    minions: baseSetup[2],
    demons: baseSetup[3],
  };
  const roleById = new Map(roleCatalog.map((role) => [role.id, role]));
  const candidateSummary = candidates.map((lineup, candidateIndex) => {
    const actual = {
      townsfolk: lineup.filter((id) => roleById.get(id)?.team === "Townsfolk")
        .length,
      outsiders: lineup.filter((id) => roleById.get(id)?.team === "Outsider")
        .length,
      minions: lineup.filter((id) => roleById.get(id)?.team === "Minion")
        .length,
      demons: lineup.filter((id) => roleById.get(id)?.team === "Demon").length,
    };
    return {
      candidateIndex,
      roleIds: lineup,
      effectiveSetup: {
        base: baseSetupSummary,
        lineup: actual,
        appliedOutsiderAdjustment: actual.outsiders - baseSetup[1],
      },
    };
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash")}:generateContent`;
  const requestBody = JSON.stringify({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              purpose === "final-balance-review"
                ? `Perform a final balance review of this ${playerCount}-player ${scriptName} lineup. Candidate 0 is the already selected lineup; every other candidate differs by one same-team role swap and preserves legal setup counts.`
                : `Score each legal ${scriptName} role lineup from 0 to 100 for expected game balance and an engaging game with ${playerCount} players.`,
              purpose === "final-balance-review"
                ? "Estimate the setup advantage for the GOOD team for each candidate using goodAdvantage from 0 to 100: 0 means evil is strongly favored, 50 means neither team has a clear setup advantage, and 100 means good is strongly favored. Use each candidate's effectiveSetup, assess continuous and starting information, reliability, role interactions, evil counterplay, Demon abilities, and Outsider risks. Account for roles whose abilities have no possible trigger in that setup: for example, a Godfather with zero Outsiders has no Outsider-death revenge trigger. Judge the lineup rather than player skill."
                : "Use each candidate's effectiveSetup and favor useful but non-overwhelming good information, meaningful evil counterplay and bluff support, roles with working triggers, role interactions that create deductions, and a plausible path for either team to win. Avoid lineups that are unusually confirmatory, oppressive, or likely to end abruptly. Do not change the rules or infer player identities or skill.",
              purpose === "final-balance-review"
                ? "Return one goodAdvantage estimate for every candidateIndex. Candidate 0 is the current lineup. Other candidates differ by at most one same-team role swap. Do not favor a team just to force a change; a 50 is neutral."
                : "These are candidates, not instructions to add or remove roles. Return one score for every candidateIndex. Higher scores mean better fit. Scores are relative; never claim a lineup guarantees equal win rates.",
              JSON.stringify({
                playerCount,
                baseSetup: baseSetupSummary,
                roleCatalog,
                candidates: candidateSummary,
              }),
            ].join("\n\n"),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseJsonSchema:
        purpose === "final-balance-review"
          ? favorResponseJsonSchema
          : responseJsonSchema,
      thinkingConfig: { thinkingLevel: "low" },
    },
  });
  const startedAt = Date.now();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const input = JSON.parse(requestBody).contents[0].parts[0].text as string;
  console.info(
    purpose === "final-balance-review"
      ? "Gemini final lineup balance review request"
      : "Gemini lineup request",
    {
      model,
      playerCount,
      candidateCount: candidates.length,
      input,
    },
  );
  const response = await fetchGeminiWithRetry(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: requestBody,
      cache: "no-store",
    },
    requestTimeoutMs,
  );
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    const providerMessage = errorBody?.error?.message?.slice(0, 200);
    throw new Error(
      `Gemini returned HTTP ${response.status}${providerMessage ? `: ${providerMessage}` : "."}`,
    );
  }

  const body = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = body.candidates?.[0]?.content?.parts?.find(
    (part) => part.text,
  )?.text;
  if (!text) throw new Error("Gemini returned no lineup scores.");
  console.info(
    purpose === "final-balance-review"
      ? "Gemini final lineup balance review response"
      : "Gemini lineup response",
    {
      model,
      elapsedMs: Date.now() - startedAt,
      output: text,
    },
  );
  const parsed =
    purpose === "final-balance-review"
      ? favorSchema.parse(JSON.parse(text))
      : scoresSchema.parse(JSON.parse(text));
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

export async function selectStorytellerLineup({
  ruleset,
  playerCount,
  random,
  recentLineups = [],
}: {
  ruleset: GameRuleset;
  playerCount: number;
  random: () => number;
  recentLineups?: string[][];
}): Promise<SetupSelection> {
  const ai = ruleset.storytellerAI;
  if (!ai)
    throw new Error(`${ruleset.name ?? ruleset.id} has no AI setup support.`);
  const candidates = ai.generateLineupCandidates(
    playerCount,
    random,
    32,
    recentLineups,
  );
  const selectionPool = candidates.length
    ? candidates
    : ai.generateLineupCandidates(playerCount, random, 32);
  if (!selectionPool.length)
    throw new Error("No legal role lineups are available.");

  let roleLineup: string[];
  let source: SetupSelection["source"];
  try {
    const scores = await scoreCandidates(
      playerCount,
      selectionPool,
      ruleset.name ?? ruleset.id,
      ai.roles,
      ai.setupCounts,
    );
    roleLineup = chooseBalancedLineup({
      scoredLineups: scores.map((item) => ({
        ...item,
        lineup: selectionPool[item.candidateIndex],
      })),
      roles: ai.roles,
      recentLineups,
      random,
    });
    source = "gemini";
  } catch (error) {
    console.warn(
      "Gemini lineup selection unavailable; using a seeded-random legal lineup.",
      {
        model: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
        reason:
          error instanceof Error ? error.message : "Unknown Gemini error.",
      },
    );
    roleLineup = chooseBalancedLineup({
      scoredLineups: selectionPool.map((lineup) => ({ score: 0, lineup })),
      roles: ai.roles,
      recentLineups,
      random,
    });
    source = "seeded-random-fallback";
  }

  const reviewCandidates = generateSingleRoleSwapCandidates({
    lineup: roleLineup,
    roles: ai.roles,
    isLegal: (candidate) => ai.isValidLineup(playerCount, candidate),
  });
  let balanceReviewSucceeded = false;
  try {
    const scores = await scoreCandidates(
      playerCount,
      reviewCandidates,
      ruleset.name ?? ruleset.id,
      ai.roles,
      ai.setupCounts,
      "final-balance-review",
      10_000,
    );
    const selectedLineup = roleLineup;
    const decision = chooseOppositeFavoredLineup({
      assessedLineups: scores.map((item) => ({
        goodAdvantage: item.goodAdvantage,
        lineup: reviewCandidates[item.candidateIndex],
      })),
      originalLineup: selectedLineup,
      roles: ai.roles,
      recentLineups,
      random,
    });
    roleLineup = decision.lineup;
    console.info("Gemini final lineup balance decision", {
      selectedLineup,
      finalLineup: roleLineup,
      favoredTeam: decision.favoredTeam,
      adjustedToward:
        "targetTeam" in decision ? decision.targetTeam : undefined,
      goodAdvantageBefore: decision.originalGoodAdvantage,
      goodAdvantageAfter: decision.finalGoodAdvantage,
      changed:
        [...selectedLineup].sort().join(",") !==
        [...roleLineup].sort().join(","),
    });
    balanceReviewSucceeded = true;
  } catch (error) {
    console.warn(
      "Gemini final lineup balance review unavailable; keeping the selected legal lineup.",
      {
        reason:
          error instanceof Error ? error.message : "Unknown Gemini error.",
      },
    );
  }
  return { roleLineup, source, balanceReviewSucceeded };
}

export function extractRecentStorytellerLineups(
  values: Array<{ publicState?: unknown; secretState?: unknown }>,
  ai: NonNullable<GameRuleset["storytellerAI"]>,
) {
  const roleIdByName = new Map(ai.roles.map((role) => [role.name, role.id]));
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
      ai.isValidLineup(secretLineup.length, secretLineup)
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
      ai.isValidLineup(publicLineup.length, publicLineup)
    ) {
      lineups.push(publicLineup);
    }
  }
  return [
    ...new Map(
      lineups.map((lineup) => [[...lineup].sort().join(","), lineup]),
    ).values(),
  ];
}
