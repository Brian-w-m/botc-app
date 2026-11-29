import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { toLobbyResponse, type LobbyViewRow } from "@/lib/rooms/lobby";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  }
  const sessionHash = getPlayerSessionHash(request);
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room to see its lobby." },
      { status: 401 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );

  // One round trip: room, session check, players, game summary and history.
  const { data, error } = await supabase.rpc("get_lobby_view", {
    p_code: code,
    p_session_hash: sessionHash,
  });
  if (error) {
    logSupabaseError("Lobby view read failed", error);
    return NextResponse.json(
      {
        error:
          "Could not load this room. Apply supabase/migrations/0008_single_round_trip_reads.sql if it has not been applied.",
      },
      { status: 500 },
    );
  }
  const result = data as { status: string; lobby?: LobbyViewRow } | null;
  if (result?.status === "room_not_found")
    return NextResponse.json(
      { error: "This room no longer exists." },
      { status: 404 },
    );
  if (result?.status !== "ok" || !result.lobby)
    return NextResponse.json(
      {
        error:
          "Your player session is not in this room. Join again to continue.",
      },
      { status: 401 },
    );

  return NextResponse.json(toLobbyResponse(result.lobby));
}
