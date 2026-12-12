import { NextResponse } from "next/server";
import { z } from "zod";
import type { GameInitializationOptions } from "@/domain/game/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { createGameRandomSeed, createSeededRandom } from "@/lib/games/random";
import { shuffleWithRandom } from "@/lib/games/random-core";
import {
  getRuleset,
  MADNESS_BREWING_RULESET_ID,
  TROUBLE_BREWING_RULESET_ID,
} from "@/lib/games/rulesets";
import { scheduleBotAction } from "@/lib/games/bots";
import { applyDevelopmentRoleOverride } from "@/lib/games/development-role-override";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";
import {
  selectTroubleBrewingLineup,
  extractRecentTroubleBrewingLineups,
} from "@/lib/games/storyteller-setup";
import {
  chooseStorytellerInformationDecisions,
  chooseStorytellerSetupDecisions,
} from "@/lib/games/storyteller-decisions";
import {
  chooseMadnessBrewingSetup,
  selectMadnessBrewingLineup,
} from "@/lib/games/madness-brewing-setup";
import { extractRecentMadnessBrewingLineups } from "@/lib/games/madness-brewing";

const restartSchema = z.object({
  commandId: z.string().uuid(),
  rulesetId: z.string().optional(),
  randomizeSeating: z.boolean().optional(),
  developmentRoleId: z.string().min(1).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  const parsed = restartSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before restarting the game." },
      { status: 401 },
    );
  if (!parsed.success)
    return NextResponse.json(
      { error: "A valid command ID is required." },
      { status: 400 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );
  // One round trip: room, session, the previous game and the active seats.
  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    includeGame: true,
    includePlayers: true,
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Game restart",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player: host, game: previousGame, players } = loaded.context;
  if (!host.is_host)
    return NextResponse.json(
      { error: "Only the host can start another game." },
      { status: 403 },
    );

  if (parsed.data.developmentRoleId && process.env.NODE_ENV === "production")
    return NextResponse.json(
      { error: "Development role selection is only available locally." },
      { status: 403 },
    );

  const { data: priorRestart, error: priorRestartError } = await supabase
    .from("game_restart_commands")
    .select("game_id, game_version")
    .eq("room_id", room.id)
    .eq("command_id", parsed.data.commandId)
    .maybeSingle();
  if (priorRestartError) {
    logSupabaseError(
      "Game restart idempotency lookup failed",
      priorRestartError,
    );
    return NextResponse.json(
      { error: "Could not verify the previous restart request." },
      { status: 500 },
    );
  }
  if (priorRestart) {
    return NextResponse.json({
      gameId: priorRestart.game_id,
      version: priorRestart.game_version,
      duplicate: true,
    });
  }

  if (!previousGame) {
    return NextResponse.json(
      { error: "A new game can only start after the current game ends." },
      { status: 409 },
    );
  }
  if (previousGame.phase !== "finished") {
    return NextResponse.json(
      { error: "A new game can only start after the current game ends." },
      { status: 409 },
    );
  }
  const ruleset = getRuleset(parsed.data.rulesetId ?? previousGame.ruleset_id);
  if (
    !ruleset ||
    (ruleset.id === previousGame.ruleset_id &&
      ruleset.version !== previousGame.ruleset_version)
  ) {
    return NextResponse.json(
      {
        error:
          "The previous game’s ruleset version is not installed on the server.",
      },
      { status: 503 },
    );
  }

  if (players.length < ruleset.minPlayers)
    return NextResponse.json(
      { error: `At least ${ruleset.minPlayers} players are required.` },
      { status: 409 },
    );
  if (players.length > ruleset.maxPlayers)
    return NextResponse.json(
      { error: `This ruleset supports at most ${ruleset.maxPlayers} players.` },
      { status: 409 },
    );

  const seed = createGameRandomSeed();
  const rosterOrder = players.map((player) => player.id);
  let setupOptions: GameInitializationOptions = {
    seatingOrder: parsed.data.randomizeSeating
      ? shuffleWithRandom(rosterOrder, createSeededRandom(`${seed}:seating`))
      : rosterOrder,
  };
  let lineupSource: "gemini" | "seeded-random-fallback" =
    "seeded-random-fallback";
  let balanceReviewSucceeded = false;
  let setupAiSucceeded = false;
  const gameParticipants = players.map((player) => ({
    id: player.id,
    displayName: player.display_name,
    isHost: player.is_host,
    isBot: player.is_bot,
  }));
  if (ruleset.id === TROUBLE_BREWING_RULESET_ID) {
    const { data: history, error: historyError } = await supabase
      .from("game_history")
      .select("public_state")
      .eq("room_id", room.id)
      .eq("ruleset_id", ruleset.id)
      .order("game_number", { ascending: false })
      .limit(20);
    if (historyError)
      logSupabaseError("Recent game setups lookup failed", historyError);
    const recentLineups =
      previousGame.ruleset_id === TROUBLE_BREWING_RULESET_ID
        ? extractRecentTroubleBrewingLineups([
            {
              publicState: previousGame.public_state,
              secretState: previousGame.secret_state,
            },
            ...(history ?? []).map((game) => ({
              publicState: game.public_state,
            })),
          ])
        : [];
    const selection = await selectTroubleBrewingLineup({
      playerCount: players.length,
      random: createSeededRandom(`${seed}:opening-lineup`),
      recentLineups,
    });
    lineupSource = selection.source;
    balanceReviewSucceeded = selection.balanceReviewSucceeded;
    setupOptions = { ...setupOptions, roleLineup: selection.roleLineup };
  } else if (ruleset.id === MADNESS_BREWING_RULESET_ID) {
    const { data: history, error: historyError } = await supabase
      .from("game_history")
      .select("public_state")
      .eq("room_id", room.id)
      .eq("ruleset_id", ruleset.id)
      .order("game_number", { ascending: false })
      .limit(20);
    if (historyError)
      logSupabaseError(
        "Recent Madness Brewing setups lookup failed",
        historyError,
      );
    const recentLineups = extractRecentMadnessBrewingLineups([
      ...(previousGame.ruleset_id === ruleset.id
        ? [
            {
              publicState: previousGame.public_state,
              secretState: previousGame.secret_state,
            },
          ]
        : []),
      ...(history ?? []).map((game) => ({ publicState: game.public_state })),
    ]);
    const selection = await selectMadnessBrewingLineup({
      playerCount: players.length,
      random: createSeededRandom(`${seed}:opening-lineup`),
      recentLineups,
    });
    lineupSource = selection.source;
    balanceReviewSucceeded = selection.balanceReviewSucceeded;
    setupOptions = { ...setupOptions, roleLineup: selection.roleLineup };
  }
  if (
    parsed.data.developmentRoleId &&
    !applyDevelopmentRoleOverride(
      ruleset,
      setupOptions,
      host.id,
      parsed.data.developmentRoleId,
      players.length,
      createSeededRandom(`${seed}:development-role`),
    )
  )
    return NextResponse.json(
      {
        error: "That role is not available in a legal lineup for this script.",
      },
      { status: 400 },
    );
  {
    const previewState = ruleset.createInitialState(
      gameParticipants,
      createSeededRandom(seed),
      setupOptions,
    );
    if (ruleset.id === TROUBLE_BREWING_RULESET_ID) {
      const choices = await chooseStorytellerSetupDecisions({
        secretState: previewState.secretState,
      });
      setupOptions = { ...setupOptions, ...choices };
      const openingPreview = ruleset.createInitialState(
        gameParticipants,
        createSeededRandom(seed),
        setupOptions,
      );
      const openingInformation = await chooseStorytellerInformationDecisions({
        secretState: openingPreview.secretState,
        actorId:
          (
            openingPreview.secretState as {
              current?: { playerId?: string } | null;
            }
          ).current?.playerId ?? "",
        command: { type: "NIGHT_CHOOSE" },
        rulesetId: ruleset.id,
        includeOpening: true,
      });
      const storytellerDecisions = {
        ...setupOptions.storytellerDecisions,
        ...openingInformation,
        ...(setupOptions.storytellerDecisions?.playerInformation ||
        openingInformation?.playerInformation
          ? {
              playerInformation: {
                ...setupOptions.storytellerDecisions?.playerInformation,
                ...openingInformation?.playerInformation,
              },
            }
          : {}),
      };
      setupOptions = {
        ...setupOptions,
        ...(Object.keys(storytellerDecisions).length
          ? { storytellerDecisions }
          : {}),
      };
      setupAiSucceeded =
        Boolean(choices) &&
        !choices?.storytellerDecisions?.aiFailed &&
        !openingInformation?.aiFailed;
    } else if (ruleset.id === MADNESS_BREWING_RULESET_ID) {
      const choices = await chooseMadnessBrewingSetup({
        secretState: previewState.secretState,
        random: createSeededRandom(`${seed}:opening-choices`),
      });
      setupOptions = { ...setupOptions, ...choices.options };
      const openingPreview = ruleset.createInitialState(
        gameParticipants,
        createSeededRandom(seed),
        setupOptions,
      );
      const openingInformation = await chooseStorytellerInformationDecisions({
        secretState: openingPreview.secretState,
        actorId:
          (
            openingPreview.secretState as {
              current?: { playerId?: string } | null;
            }
          ).current?.playerId ?? "",
        command: { type: "NIGHT_CHOOSE" },
        rulesetId: ruleset.id,
        includeOpening: true,
      });
      const storytellerDecisions = {
        ...setupOptions.storytellerDecisions,
        ...openingInformation,
        ...(setupOptions.storytellerDecisions?.playerInformation ||
        openingInformation?.playerInformation
          ? {
              playerInformation: {
                ...setupOptions.storytellerDecisions?.playerInformation,
                ...openingInformation?.playerInformation,
              },
            }
          : {}),
      };
      setupOptions = {
        ...setupOptions,
        ...(Object.keys(storytellerDecisions).length
          ? { storytellerDecisions }
          : {}),
      };
      setupAiSucceeded = choices.succeeded && !openingInformation?.aiFailed;
    }
    setupOptions.aiEnabled =
      lineupSource === "gemini" && balanceReviewSucceeded && setupAiSucceeded;
  }
  const { data: latestPlayers, error: latestPlayersError } = await supabase
    .from("players")
    .select("id, seat_order")
    .eq("room_id", room.id)
    .is("session_revoked_at", null)
    .gt("session_expires_at", new Date().toISOString())
    .order("seat_order", { ascending: true });
  if (latestPlayersError) {
    logSupabaseError(
      "Lobby recheck after lineup selection failed",
      latestPlayersError,
    );
    return NextResponse.json(
      { error: "Could not confirm the lobby is unchanged." },
      { status: 500 },
    );
  }
  if (
    (latestPlayers ?? []).length !== players.length ||
    (latestPlayers ?? []).some(
      (player, index) => player.id !== players[index]?.id,
    )
  ) {
    return NextResponse.json(
      {
        error:
          "The player list changed while the opening lineup was being selected. Try starting again.",
      },
      { status: 409 },
    );
  }
  let initialState;
  try {
    initialState = ruleset.createInitialState(
      gameParticipants,
      createSeededRandom(seed),
      setupOptions,
    );
    initialState = scheduleBotAction(ruleset, initialState, Date.now() + 5000);
  } catch (cause) {
    console.error("Ruleset restart initialization failed", cause);
    return NextResponse.json(
      { error: "The installed ruleset could not initialize another game." },
      { status: 500 },
    );
  }

  const { data, error } = await supabase.rpc("restart_room_game", {
    p_room_id: room.id,
    p_actor_player_id: host.id,
    p_command_id: parsed.data.commandId,
    p_ruleset_id: ruleset.id,
    p_ruleset_version: ruleset.version,
    p_min_players: ruleset.minPlayers,
    p_max_players: ruleset.maxPlayers,
    p_phase: initialState.phase,
    p_day_number: initialState.dayNumber,
    p_public_state: initialState.publicState,
    p_secret_state: initialState.secretState,
    p_random_seed: seed,
  });
  if (error) {
    if (error.code === "42501")
      return NextResponse.json(
        { error: "Only the host can start another game." },
        { status: 403 },
      );
    if (error.code === "P0001" && error.message === "GAME_NOT_FINISHED")
      return NextResponse.json(
        { error: "The current game has not finished." },
        { status: 409 },
      );
    if (error.code === "P0001" && error.message === "NOT_ENOUGH_PLAYERS")
      return NextResponse.json(
        { error: `At least ${ruleset.minPlayers} players are required.` },
        { status: 409 },
      );
    if (error.code === "P0001" && error.message === "TOO_MANY_PLAYERS")
      return NextResponse.json(
        {
          error: `This ruleset supports at most ${ruleset.maxPlayers} players.`,
        },
        { status: 409 },
      );
    logSupabaseError("Game restart transaction failed", error);
    return NextResponse.json(
      {
        error:
          "Could not restart the game. Apply migration 0010_restart_game_rows.sql if it has not been applied.",
      },
      { status: 500 },
    );
  }
  const result = Array.isArray(data) ? data[0] : null;
  if (!result)
    return NextResponse.json(
      { error: "The server did not confirm the game restart." },
      { status: 500 },
    );
  if (!result.duplicate)
    publishRoomVersionAfterResponse(supabase, room.id, result.game_version);
  return NextResponse.json({
    gameId: result.game_id,
    version: result.game_version,
    duplicate: result.duplicate,
  });
}
