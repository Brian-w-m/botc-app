import "server-only";
import { z } from "zod";
import { fetchGeminiWith503Retry } from "@/lib/games/gemini-request";
import type { GameInitializationOptions } from "@/domain/game/types";
import {
  chooseBalancedLineup,
  chooseOppositeFavoredLineup,
  generateSingleRoleSwapCandidates,
} from "@/lib/games/lineup-selection";
import {
  generateMadnessBrewingLineupCandidates,
  isValidMadnessBrewingLineup,
  madnessBrewingRoles,
} from "@/lib/games/madness-brewing";

export type MadnessLineupSelection = {
  roleLineup: string[];
  source: "gemini" | "seeded-random-fallback";
  balanceReviewSucceeded: boolean;
};

const scoreSchema = z.object({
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
const timeoutMs = 20_000;

function pick<T>(items: T[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}

async function requestJson<T>(
  kind: "lineup" | "lineup-review" | "setup",
  prompt: string,
  schema: unknown,
  parse: (value: unknown) => T,
  requestTimeoutMs = timeoutMs,
) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const startedAt = Date.now();
  console.info(`Gemini Madness Brewing ${kind} request`, {
    model,
    input: prompt,
  });
  const response = await fetchGeminiWith503Retry(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          thinkingConfig: { thinkingLevel: "low" },
        },
      }),
      cache: "no-store",
    },
    requestTimeoutMs,
  );
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  } | null;
  if (!response.ok)
    throw new Error(
      `Gemini returned HTTP ${response.status}: ${body?.error?.message ?? "Request failed."}`,
    );
  const text = body?.candidates?.[0]?.content?.parts?.find(
    (part) => part.text,
  )?.text;
  if (!text) throw new Error("Gemini returned no decision.");
  console.info(`Gemini Madness Brewing ${kind} response`, {
    model,
    elapsedMs: Date.now() - startedAt,
    output: text,
  });
  return parse(JSON.parse(text));
}

export async function selectMadnessBrewingLineup({
  playerCount,
  random,
  recentLineups = [],
}: {
  playerCount: number;
  random: () => number;
  recentLineups?: string[][];
}): Promise<MadnessLineupSelection> {
  const candidates = generateMadnessBrewingLineupCandidates(
    playerCount,
    random,
    32,
    recentLineups,
  );
  const availableCandidates = candidates.length
    ? candidates
    : generateMadnessBrewingLineupCandidates(playerCount, random, 32);
  if (!availableCandidates.length)
    throw new Error("No legal Madness Brewing lineups are available.");
  const prompt = [
    `Score each legal Madness Brewing role lineup from 0 to 100 for expected balance and an engaging game with ${playerCount} players.`,
    "Favor useful information, meaningful evil counterplay, role interactions, and a plausible path for either team to win. Consider the different Demon abilities and legal Outsider modifiers. Do not modify candidates or claim a lineup guarantees equal win rates.",
    "Madness Brewing is a custom script. Score only the supplied candidates and return one score for every candidateIndex.",
    JSON.stringify({
      roleCatalog: madnessBrewingRoles.map(({ id, name, team, ability }) => ({
        id,
        name,
        team,
        ability,
      })),
      recentLineups,
      candidates: availableCandidates.map((roleIds, candidateIndex) => ({
        candidateIndex,
        roleIds,
      })),
    }),
  ].join("\n\n");
  let roleLineup: string[];
  let source: MadnessLineupSelection["source"];
  try {
    const parsed = await requestJson(
      "lineup",
      prompt,
      {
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
      },
      (value) => scoreSchema.parse(value),
    );
    const seen = new Set<number>();
    for (const score of parsed.scores) {
      if (
        score.candidateIndex >= availableCandidates.length ||
        seen.has(score.candidateIndex)
      )
        throw new Error("Gemini returned invalid scores.");
      seen.add(score.candidateIndex);
    }
    if (seen.size !== availableCandidates.length)
      throw new Error("Gemini did not score every candidate.");
    const scored = parsed.scores.map((item) => ({
      ...item,
      lineup: availableCandidates[item.candidateIndex],
    }));
    roleLineup = chooseBalancedLineup({
      scoredLineups: scored,
      roles: madnessBrewingRoles,
      recentLineups,
      random,
    });
    source = "gemini";
  } catch (error) {
    console.warn(
      "Gemini Madness Brewing lineup selection unavailable; using a seeded-random legal lineup.",
      {
        reason: error instanceof Error ? error.message : String(error),
      },
    );
    roleLineup = chooseBalancedLineup({
      scoredLineups: availableCandidates.map((lineup) => ({
        score: 0,
        lineup,
      })),
      roles: madnessBrewingRoles,
      recentLineups,
      random,
    });
    source = "seeded-random-fallback";
  }

  const reviewCandidates = generateSingleRoleSwapCandidates({
    lineup: roleLineup,
    roles: madnessBrewingRoles,
    isLegal: (candidate) => isValidMadnessBrewingLineup(playerCount, candidate),
  });
  let balanceReviewSucceeded = false;
  try {
    const reviewPrompt = [
      `Perform a final balance review of this ${playerCount}-player Madness Brewing lineup. Candidate 0 is the already selected lineup; every other candidate differs by one same-team role swap and preserves the Demon and setup counts.`,
      "Estimate the setup advantage for the GOOD team for each candidate using goodAdvantage from 0 to 100: 0 means evil is strongly favored, 50 means neither team has a clear setup advantage, and 100 means good is strongly favored. Assess continuous and starting information, reliability, role interactions, evil counterplay, distinctive Demon abilities, and Outsider risks. Judge the lineup rather than player skill.",
      "Return one goodAdvantage estimate for every candidateIndex. Candidate 0 is the current lineup. Other candidates differ by exactly one same-team role swap. Do not favor a team just to force a change; a 50 is neutral.",
      JSON.stringify({
        roleCatalog: madnessBrewingRoles.map(({ id, name, team, ability }) => ({
          id,
          name,
          team,
          ability,
        })),
        recentLineups,
        candidates: reviewCandidates.map((roleIds, candidateIndex) => ({
          candidateIndex,
          roleIds,
        })),
      }),
    ].join("\n\n");
    const parsed = await requestJson(
      "lineup-review",
      reviewPrompt,
      {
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
      },
      (value) => favorSchema.parse(value),
      10_000,
    );
    const seen = new Set<number>();
    for (const score of parsed.scores) {
      if (
        score.candidateIndex >= reviewCandidates.length ||
        seen.has(score.candidateIndex)
      )
        throw new Error("Gemini returned invalid final lineup scores.");
      seen.add(score.candidateIndex);
    }
    if (seen.size !== reviewCandidates.length)
      throw new Error("Gemini did not score every final lineup candidate.");
    const selectedLineup = roleLineup;
    const decision = chooseOppositeFavoredLineup({
      assessedLineups: parsed.scores.map((item) => ({
        goodAdvantage: item.goodAdvantage,
        lineup: reviewCandidates[item.candidateIndex],
      })),
      originalLineup: selectedLineup,
      roles: madnessBrewingRoles,
      recentLineups,
      random,
    });
    roleLineup = decision.lineup;
    console.info("Gemini final Madness Brewing lineup balance decision", {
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
      "Gemini final Madness Brewing lineup review unavailable; keeping the selected legal lineup.",
      {
        reason: error instanceof Error ? error.message : String(error),
      },
    );
  }
  return { roleLineup, source, balanceReviewSucceeded };
}

type SetupPlayer = { id: string; realRole: string; role: string; team: string };
type SetupState = { players?: SetupPlayer[]; order?: string[] };
const setupSchema = z.object({
  drunkBelievedRole: z.string(),
  lunaticBelievedDemon: z.string(),
  marionetteBelievedRole: z.string(),
  redHerringSeat: z.number().int(),
  demonBluffs: z.array(z.string()),
});

export async function chooseMadnessBrewingSetup({
  secretState,
  random,
}: {
  secretState: unknown;
  random: () => number;
}): Promise<{
  options: Pick<
    GameInitializationOptions,
    | "drunkBelievedRole"
    | "lunaticBelievedDemon"
    | "marionetteBelievedRole"
    | "redHerringPlayerId"
    | "demonBluffs"
  >;
  succeeded: boolean;
}> {
  const state = secretState as SetupState;
  const players = state.players ?? [];
  const order = state.order?.length
    ? state.order
    : players.map((player) => player.id);
  const seatById = new Map(order.map((id, index) => [id, index]));
  const played = new Set(
    players.map((player) =>
      player.realRole === "drunk" ? player.role : player.realRole,
    ),
  );
  const drunk = players.find((player) => player.realRole === "drunk");
  const lunatic = players.find((player) => player.realRole === "lunatic");
  const marionette = players.find((player) => player.realRole === "marionette");
  const townsfolk = madnessBrewingRoles.filter(
    (role) => role.team === "Townsfolk",
  );
  const goodCharacters = madnessBrewingRoles.filter(
    (role) => role.team === "Townsfolk" || role.team === "Outsider",
  );
  const demonRoles = madnessBrewingRoles.filter(
    (role) => role.team === "Demon",
  );
  const goodPlayers = players.filter(
    (player) => player.team === "Townsfolk" || player.team === "Outsider",
  );
  const legalDrunk = townsfolk.filter((role) => !played.has(role.id));
  const legalBluffs = townsfolk.filter((role) => !played.has(role.id));
  const fallback = () => {
    const drunkBelievedRole = drunk
      ? pick(legalDrunk.length ? legalDrunk : townsfolk, random).id
      : "";
    const legalMarionetteBeliefs = goodCharacters.filter(
      (role) => !played.has(role.id) && role.id !== drunkBelievedRole,
    );
    return {
      drunkBelievedRole,
      lunaticBelievedDemon: lunatic
        ? pick(
            demonRoles.filter((role) => played.has(role.id)),
            random,
          ).id
        : "",
      marionetteBelievedRole: marionette
        ? pick(legalMarionetteBeliefs, random).id
        : "",
      redHerringPlayerId: pick(goodPlayers, random).id,
      demonBluffs: shuffle(legalBluffs, random)
        .slice(0, 3)
        .map((role) => role.id),
    };
  };
  const legalLunaticDemons = lunatic
    ? demonRoles.filter((role) => played.has(role.id)).map((role) => role.id)
    : [];
  const legalMarionetteBeliefs = marionette
    ? goodCharacters
        .filter((role) => !played.has(role.id))
        .map((role) => role.id)
    : [];
  const legalRedHerringSeats = goodPlayers.map((player) =>
    seatById.get(player.id),
  );
  const legalDrunkBeliefs = drunk ? legalDrunk.map((role) => role.id) : [""];
  const legalBluffIds = legalBluffs.map((role) => role.id);
  try {
    const choices = await requestJson(
      "setup",
      [
        "Choose legal Madness Brewing setup information: a Drunk Townsfolk disguise if present, the Lunatic's believed Demon if present, the Marionette's believed good character if present, one good player as the Fortune Teller's fixed red herring, and three distinct out-of-play Townsfolk Demon bluffs.",
        "Use only IDs from the corresponding legal lists. Never return `drunk` as a disguise or Demon bluff: the Drunk is an Outsider, not a Townsfolk role. The redHerringSeat must be copied exactly from legalRedHerringSeats; these are zero-based seat indexes. Return an empty role string when that character is absent.",
        JSON.stringify({
          players: players.map((player) => ({
            seat: seatById.get(player.id),
            role: player.realRole,
            believedRole: player.role,
            team: player.team,
          })),
          legalDrunkBeliefs,
          legalLunaticDemons,
          legalMarionetteBeliefs,
          legalRedHerringSeats,
          legalBluffs: legalBluffIds,
        }),
      ].join("\n\n"),
      {
        type: "OBJECT",
        properties: {
          drunkBelievedRole: {
            type: "STRING",
            enum: legalDrunkBeliefs.length ? legalDrunkBeliefs : [""],
          },
          lunaticBelievedDemon: {
            type: "STRING",
            enum: legalLunaticDemons.length ? legalLunaticDemons : [""],
          },
          marionetteBelievedRole: {
            type: "STRING",
            enum: legalMarionetteBeliefs.length ? legalMarionetteBeliefs : [""],
          },
          redHerringSeat: {
            type: "INTEGER",
            enum: legalRedHerringSeats,
          },
          demonBluffs: {
            type: "ARRAY",
            minItems: 3,
            maxItems: 3,
            items: {
              type: "STRING",
              ...(legalBluffIds.length ? { enum: legalBluffIds } : {}),
            },
          },
        },
        required: [
          "drunkBelievedRole",
          "lunaticBelievedDemon",
          "marionetteBelievedRole",
          "redHerringSeat",
          "demonBluffs",
        ],
      },
      (value) => setupSchema.parse(value),
    );
    const violations = [
      drunk &&
        !legalDrunkBeliefs.includes(choices.drunkBelievedRole) &&
        "Drunk disguise is not an available Townsfolk role",
      lunatic &&
        !legalLunaticDemons.includes(choices.lunaticBelievedDemon) &&
        "Lunatic belief is not a Demon in play",
      marionette &&
        !legalMarionetteBeliefs.includes(choices.marionetteBelievedRole) &&
        "Marionette belief is not an available good character",
      drunk &&
        marionette &&
        choices.drunkBelievedRole === choices.marionetteBelievedRole &&
        "Drunk and Marionette beliefs must be different characters",
      !goodPlayers.some(
        (player) => seatById.get(player.id) === choices.redHerringSeat,
      ) && "redHerringSeat is not a zero-based seat occupied by a good player",
      choices.demonBluffs.length !== 3 &&
        "there are not exactly three Demon bluffs",
      new Set(choices.demonBluffs).size !== choices.demonBluffs.length &&
        "Demon bluffs contain duplicates",
      choices.demonBluffs.some((role) => !legalBluffIds.includes(role)) &&
        "a Demon bluff is not an out-of-play Townsfolk role",
    ].filter(Boolean);
    if (violations.length)
      throw new Error(
        `Gemini returned illegal Madness Brewing setup choices: ${violations.join("; ")}.`,
      );
    return {
      succeeded: true,
      options: {
        ...(drunk ? { drunkBelievedRole: choices.drunkBelievedRole } : {}),
        ...(lunatic
          ? { lunaticBelievedDemon: choices.lunaticBelievedDemon }
          : {}),
        ...(marionette
          ? { marionetteBelievedRole: choices.marionetteBelievedRole }
          : {}),
        redHerringPlayerId: goodPlayers.find(
          (player) => seatById.get(player.id) === choices.redHerringSeat,
        )!.id,
        demonBluffs: choices.demonBluffs,
      },
    };
  } catch (error) {
    console.warn(
      "Gemini Madness Brewing setup choices unavailable; using seeded-random choices.",
      {
        reason: error instanceof Error ? error.message : String(error),
      },
    );
    const choices = fallback();
    return {
      succeeded: false,
      options: {
        ...(drunk ? { drunkBelievedRole: choices.drunkBelievedRole } : {}),
        ...(lunatic
          ? { lunaticBelievedDemon: choices.lunaticBelievedDemon }
          : {}),
        ...(marionette
          ? { marionetteBelievedRole: choices.marionetteBelievedRole }
          : {}),
        redHerringPlayerId: choices.redHerringPlayerId,
        demonBluffs: choices.demonBluffs,
      },
    };
  }
}

function shuffle<T>(values: T[], random: () => number) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
