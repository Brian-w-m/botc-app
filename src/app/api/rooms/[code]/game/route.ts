import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { getRuleset, TROUBLE_BREWING_RULESET_ID } from "@/lib/games/rulesets";
import { buildGameSnapshot } from "@/lib/games/snapshot";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room to view its game." },
      { status: 401 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );

  // One round trip: room, session check and game.
  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    includeGame: true,
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Game view",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player, game } = loaded.context;

  if (!game) {
    const rulesetId = room.ruleset_id ?? TROUBLE_BREWING_RULESET_ID;
    const ruleset = getRuleset(rulesetId);
    return NextResponse.json({
      game: null,
      rulesetId,
      currentPlayerId: player.id,
      isHost: player.is_host,
      rulesetAvailable: ruleset !== null,
      rulesetPlayerRange: ruleset
        ? { min: ruleset.minPlayers, max: ruleset.maxPlayers }
        : null,
    });
  }

  const ruleset = getRuleset(game.ruleset_id);
  if (!ruleset || ruleset.version !== game.ruleset_version) {
    return NextResponse.json(
      { error: "This game’s ruleset version is not installed on the server." },
      { status: 503 },
    );
  }

  return NextResponse.json(
    buildGameSnapshot(ruleset, room.id, player, game, {
      phase: game.phase,
      dayNumber: game.day_number,
      publicState: game.public_state,
      secretState: game.secret_state,
    }),
  );
}
