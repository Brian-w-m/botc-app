import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";
import { toLobbyResponse, type LobbyViewRow } from "@/lib/rooms/lobby";

const readySchema = z.object({ ready: z.boolean() });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  const parsed = readySchema.safeParse(await request.json().catch(() => null));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  }
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before changing your status." },
      { status: 401 },
    );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Choose ready or not ready." },
      { status: 400 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );

  // One round trip: validates the room and session, updates the seat, and
  // returns the refreshed lobby so the client doesn't need to refetch it.
  const { data, error } = await supabase.rpc("set_player_ready", {
    p_code: code,
    p_session_hash: sessionHash,
    p_ready: parsed.data.ready,
  });
  if (error) {
    logSupabaseError("Ready status update failed", error);
    return NextResponse.json(
      { error: "Could not update your ready status." },
      { status: 500 },
    );
  }
  const result = data as { status: string; lobby?: LobbyViewRow } | null;
  if (result?.status === "room_not_found")
    return NextResponse.json(
      { error: "This room no longer exists." },
      { status: 404 },
    );
  if (result?.status === "locked")
    return NextResponse.json(
      { error: "Ready status is locked while a game is running." },
      { status: 409 },
    );
  if (result?.status !== "ok" || !result.lobby)
    return NextResponse.json(
      { error: "Your player session is not in this room." },
      { status: 401 },
    );

  publishRoomVersionAfterResponse(supabase, result.lobby.room.id, Date.now());
  return NextResponse.json({
    ready: parsed.data.ready,
    lobby: toLobbyResponse(result.lobby),
  });
}
