import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { toLobbyResponse, type LobbyViewRow } from "@/lib/rooms/lobby";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

const seatingSchema = z.object({
  playerIds: z
    .array(z.string().uuid())
    .min(1)
    .max(15)
    .refine(
      (playerIds) => new Set(playerIds).size === playerIds.length,
      "Player IDs must be unique.",
    ),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  const body = seatingSchema.safeParse(await request.json().catch(() => null));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before changing the seating order." },
      { status: 401 },
    );
  if (!body.success)
    return NextResponse.json(
      { error: "The seating order is invalid." },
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
    logLabel: "Seating order",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player: host } = loaded.context;
  if (!host.is_host)
    return NextResponse.json(
      { error: "Only the host can change the seating order." },
      { status: 403 },
    );

  const { error } = await supabase.rpc("reorder_room_players", {
    p_room_id: room.id,
    p_host_player_id: host.id,
    p_player_ids: body.data.playerIds,
  });
  if (error) {
    if (error.code === "42501")
      return NextResponse.json(
        { error: "Only the host can change the seating order." },
        { status: 403 },
      );
    if (error.code === "P0001" && error.message === "ROOM_NOT_REORDERABLE")
      return NextResponse.json(
        { error: "Seats can only be rearranged while waiting for a game." },
        { status: 409 },
      );
    if (error.code === "P0001" && error.message === "ROSTER_CHANGED")
      return NextResponse.json(
        { error: "The player list changed. Refresh and try again." },
        { status: 409 },
      );
    logSupabaseError("Seating order update failed", error);
    return NextResponse.json(
      {
        error:
          "Could not update the seating order. Apply supabase/migrations/0014_room_seat_order.sql if it has not been applied.",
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
    logSupabaseError("Lobby view after seating update failed", viewError);
  const lobby = view as { status: string; lobby?: LobbyViewRow } | null;
  return NextResponse.json({
    lobby:
      lobby?.status === "ok" && lobby.lobby
        ? toLobbyResponse(lobby.lobby)
        : null,
  });
}
