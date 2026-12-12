import { NextResponse } from "next/server";
import type { GameInitializationOptions } from "@/domain/game/types";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { getRuleset, TROUBLE_BREWING_RULESET_ID } from "@/lib/games/rulesets";
import { createGameRandomSeed, createSeededRandom } from "@/lib/games/random";
import { shuffleWithRandom } from "@/lib/games/random-core";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";
import { scheduleBotAction } from "@/lib/games/bots";
import { applyDevelopmentRoleOverride } from "@/lib/games/development-role-override";
import {
  extractRecentTroubleBrewingLineups,
  selectTroubleBrewingLineup,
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
import { MADNESS_BREWING_RULESET_ID } from "@/lib/games/rulesets";

const startSchema = z.object({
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
  const parsed = startSchema.safeParse(await request.json().catch(() => null));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before starting a game." },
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

  // One round trip: room, session and the active seats.
  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    includeGame: true,
    includePlayers: true,
    commandId: parsed.data.commandId,
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Game start",
  });
  if (!loaded.ok) return loaded.response;
  const {
    room,
    player: actor,
    game: existingGame,
    commandSeen,
    players: activePlayers,
  } = loaded.context;
  if (!actor.is_host)
    return NextResponse.json(
      { error: "Only the room creator can start this game." },
      { status: 403 },
    );

  if (parsed.data.developmentRoleId && process.env.NODE_ENV === "production")
    return NextResponse.json(
      { error: "Development role selection is only available locally." },
      { status: 403 },
    );

  if (existingGame) {
    if (commandSeen) {
      return NextResponse.json({
        gameId: existingGame.id,
        version: existingGame.version,
        duplicate: true,
      });
    }
    return NextResponse.json(
      { error: "A game has already started in this room." },
      { status: 409 },
    );
  }

  const ruleset = getRuleset(
    parsed.data.rulesetId ?? room.ruleset_id ?? TROUBLE_BREWING_RULESET_ID,
  );
  if (!ruleset) {
    return NextResponse.json(
      {
        error: "The selected script is unavailable on the server.",
      },
      { status: 503 },
    );
  }

  if (activePlayers.length < ruleset.minPlayers) {
    return NextResponse.json(
      {
        error: `At least ${ruleset.minPlayers} players are required to start.`,
      },
      { status: 409 },
    );
  }
  if (activePlayers.length > ruleset.maxPlayers) {
    return NextResponse.json(
      { error: `This ruleset supports at most ${ruleset.maxPlayers} players.` },
      { status: 409 },
    );
  }

  const seed = createGameRandomSeed();
  const gameParticipants = activePlayers.map((player) => ({
    id: player.id,
    displayName: player.display_name,
    isHost: player.is_host,
    isBot: player.is_bot,
  }));
  const rosterOrder = activePlayers.map((player) => player.id);
  let setupOptions: GameInitializationOptions = {
    seatingOrder: parsed.data.randomizeSeating
      ? shuffleWithRandom(rosterOrder, createSeededRandom(`${seed}:seating`))
      : rosterOrder,
  };
  const applyRequestedRole = () =>
    !parsed.data.developmentRoleId ||
    applyDevelopmentRoleOverride(
      ruleset,
      setupOptions,
      actor.id,
      parsed.data.developmentRoleId,
      activePlayers.length,
      createSeededRandom(`${seed}:development-role`),
    );
  const invalidRequestedRole = () =>
    NextResponse.json(
      {
        error: "That role is not available in a legal lineup for this script.",
      },
      { status: 400 },
    );
  let lineupSource: "gemini" | "seeded-random-fallback" =
    "seeded-random-fallback";
  let balanceReviewSucceeded = false;
  let setupAiSucceeded = false;
  if (ruleset.id === TROUBLE_BREWING_RULESET_ID) {
    const { data: history, error: historyError } = await supabase
      .from("game_history")
      .select("public_state")
      .eq("room_id", room.id)
      .eq("ruleset_id", ruleset.id)
      .order("game_number", { ascending: false })
      .limit(20);
    if (historyError)
      logSupabaseError(
        "Recent Trouble Brewing setups lookup failed",
        historyError,
      );
    const lineupSelection = await selectTroubleBrewingLineup({
      playerCount: activePlayers.length,
      random: createSeededRandom(`${seed}:opening-lineup`),
      recentLineups: extractRecentTroubleBrewingLineups(
        (history ?? []).map((game) => ({ publicState: game.public_state })),
      ),
    });
    lineupSource = lineupSelection.source;
    balanceReviewSucceeded = lineupSelection.balanceReviewSucceeded;
    setupOptions = { ...setupOptions, roleLineup: lineupSelection.roleLineup };
    if (!applyRequestedRole()) return invalidRequestedRole();
    try {
      const previewState = ruleset.createInitialState(
        gameParticipants,
        createSeededRandom(seed),
        setupOptions,
      );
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
    } catch (cause) {
      console.error("Storyteller setup decision preparation failed", cause);
    }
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
    const lineupSelection = await selectMadnessBrewingLineup({
      playerCount: activePlayers.length,
      random: createSeededRandom(`${seed}:opening-lineup`),
      recentLineups: extractRecentMadnessBrewingLineups(
        (history ?? []).map((game) => ({ publicState: game.public_state })),
      ),
    });
    lineupSource = lineupSelection.source;
    balanceReviewSucceeded = lineupSelection.balanceReviewSucceeded;
    setupOptions = { ...setupOptions, roleLineup: lineupSelection.roleLineup };
    if (!applyRequestedRole()) return invalidRequestedRole();
    try {
      const previewState = ruleset.createInitialState(
        gameParticipants,
        createSeededRandom(seed),
        setupOptions,
      );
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
    } catch (cause) {
      console.error("Madness Brewing setup decisions unavailable", cause);
    }
  }
  if (
    parsed.data.developmentRoleId &&
    ruleset.id !== TROUBLE_BREWING_RULESET_ID &&
    ruleset.id !== MADNESS_BREWING_RULESET_ID &&
    !applyRequestedRole()
  )
    return invalidRequestedRole();
  if (setupOptions) {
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
    (latestPlayers ?? []).length !== activePlayers.length ||
    (latestPlayers ?? []).some(
      (player, index) => player.id !== activePlayers[index]?.id,
    )
  ) {
    return NextResponse.json(
      {
        error:
          "The lobby changed while the opening lineup was being selected. Try starting again.",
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
    console.error("Ruleset initialization failed", cause);
    return NextResponse.json(
      { error: "The installed ruleset could not initialize this game." },
      { status: 500 },
    );
  }

  const { data, error } = await supabase.rpc("start_room_game", {
    p_room_id: room.id,
    p_actor_player_id: actor.id,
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
        { error: "Only the room creator can start this game." },
        { status: 403 },
      );
    if (error.code === "P0001") {
      if (error.message === "TOO_MANY_PLAYERS")
        return NextResponse.json(
          {
            error: `This ruleset supports at most ${ruleset.maxPlayers} players.`,
          },
          { status: 409 },
        );
      if (error.message === "NOT_ENOUGH_PLAYERS")
        return NextResponse.json(
          {
            error: `At least ${ruleset.minPlayers} players are required to start.`,
          },
          { status: 409 },
        );
      return NextResponse.json(
        {
          error:
            "The room changed before the game could start. Refresh and try again.",
        },
        { status: 409 },
      );
    }
    logSupabaseError("Game start transaction failed", error);
    return NextResponse.json(
      { error: "Could not start the game." },
      { status: 500 },
    );
  }

  const result = Array.isArray(data) ? data[0] : null;
  if (!result)
    return NextResponse.json(
      { error: "The server did not confirm the game start." },
      { status: 500 },
    );
  if (!result.duplicate)
    publishRoomVersionAfterResponse(supabase, room.id, result.game_version);
  return NextResponse.json(
    {
      gameId: result.game_id,
      version: result.game_version,
      duplicate: result.duplicate,
    },
    { status: 201 },
  );
}
