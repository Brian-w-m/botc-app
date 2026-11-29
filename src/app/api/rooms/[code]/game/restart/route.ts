import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { createGameRandomSeed, createSeededRandom } from "@/lib/games/random";
import { getRuleset } from "@/lib/games/rulesets";
import { scheduleBotAction } from "@/lib/games/bots";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

const restartSchema = z.object({ commandId: z.string().uuid() });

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

  if (!previousGame || previousGame.phase !== "finished") {
    return NextResponse.json(
      { error: "A new game can only start after the current game ends." },
      { status: 409 },
    );
  }
  const ruleset = getRuleset(previousGame.ruleset_id);
  if (!ruleset || ruleset.version !== previousGame.ruleset_version) {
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
  let initialState;
  try {
    initialState = ruleset.createInitialState(
      players.map((player) => ({
        id: player.id,
        displayName: player.display_name,
        isHost: player.is_host,
        isBot: player.is_bot,
      })),
      createSeededRandom(seed),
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
          "Could not restart the game. Apply migration 0004_lobby_bots.sql if it has not been applied.",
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
