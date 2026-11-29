import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

export async function DELETE(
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
      { error: "Your player session is missing or expired." },
      { status: 401 },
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
    unauthorizedMessage: "Your player session has expired or was revoked.",
    logLabel: "Session revocation",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player } = loaded.context;

  const { data: left, error } = await supabase.rpc("leave_room_lobby", {
    p_room_id: room.id,
    p_player_id: player.id,
  });
  if (error) {
    logSupabaseError("Lobby leave failed", error);
    return NextResponse.json(
      { error: "Could not revoke this player session." },
      { status: 500 },
    );
  }
  if (!left)
    return NextResponse.json(
      {
        error:
          "A game is already in progress; this session must stay active so you can reconnect.",
      },
      { status: 409 },
    );
  publishRoomVersionAfterResponse(supabase, room.id, Date.now());
  return NextResponse.json({ revoked: true });
}
