import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { toLobbyResponse, type LobbyViewRow } from "@/lib/rooms/lobby";
import { getRuleset } from "@/lib/games/rulesets";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

const rulesetSchema = z.object({ rulesetId: z.string().min(1) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  const body = rulesetSchema.safeParse(await request.json().catch(() => null));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before choosing a script." },
      { status: 401 },
    );
  if (!body.success || !getRuleset(body.data.rulesetId))
    return NextResponse.json(
      { error: "Choose an available script." },
      { status: 400 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );

  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Script selection",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player: host } = loaded.context;
  if (!host.is_host)
    return NextResponse.json(
      { error: "Only the host can choose the script." },
      { status: 403 },
    );

  const { error } = await supabase.rpc("select_room_ruleset", {
    p_room_id: room.id,
    p_host_player_id: host.id,
    p_ruleset_id: body.data.rulesetId,
  });
  if (error) {
    if (error.code === "42501")
      return NextResponse.json(
        { error: "Only the host can choose the script." },
        { status: 403 },
      );
    if (error.code === "P0001" && error.message === "ROOM_NOT_SELECTABLE")
      return NextResponse.json(
        {
          error:
            "The script can only be changed while the room is waiting for a game.",
        },
        { status: 409 },
      );
    logSupabaseError("Script selection failed", error);
    return NextResponse.json(
      {
        error:
          "Could not save the script selection. Apply supabase/migrations/0015_room_ruleset_selection.sql if it has not been applied.",
      },
      { status: 500 },
    );
  }

  publishRoomVersionAfterResponse(supabase, room.id, Date.now());
  const { data: view, error: viewError } = await supabase.rpc(
    "get_lobby_view",
    { p_code: code, p_session_hash: sessionHash },
  );
  if (viewError)
    logSupabaseError("Lobby view after script selection failed", viewError);
  const lobbyResult = view as { status: string; lobby?: LobbyViewRow } | null;
  return NextResponse.json({
    lobby:
      lobbyResult?.status === "ok" && lobbyResult.lobby
        ? toLobbyResponse(lobbyResult.lobby)
        : null,
  });
}
