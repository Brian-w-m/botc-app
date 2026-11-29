import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPlayerSession, logSupabaseError } from "@/lib/rooms/session";
import { rateLimitBucketKey } from "@/lib/rooms/rate-limit";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

const joinSchema = z.object({
  displayName: z.string().trim().min(2).max(24),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter a valid six-character room code." },
      { status: 400 },
    );
  }

  const parsed = joinSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a display name between 2 and 24 characters." },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );

  const session = createPlayerSession();
  // One round trip: rate limit, room lookup and seat insert.
  const { data, error } = await supabase.rpc("join_room_by_code", {
    p_code: code,
    p_display_name: parsed.data.displayName,
    p_session_token_hash: session.tokenHash,
    p_session_expires_at: session.expiresAt,
    p_rate_bucket: rateLimitBucketKey(request, "join-room"),
    p_rate_limit: 30,
    p_rate_window: 10 * 60,
  });

  if (error) {
    if (error.code === "P0001" && error.message === "ROOM_NOT_JOINABLE") {
      return NextResponse.json(
        { error: "This room is no longer accepting players." },
        { status: 409 },
      );
    }
    logSupabaseError("Player join failed", error);
    return NextResponse.json(
      {
        error:
          "Could not join this room. Check your migrations and server logs.",
      },
      { status: 500 },
    );
  }

  const result = data as {
    status: string;
    room_id?: string;
    player_id?: string;
    retry_after_seconds?: number;
  } | null;
  switch (result?.status) {
    case "ok":
      break;
    case "rate_limited":
      return NextResponse.json(
        { error: "Too many join attempts. Try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(result.retry_after_seconds ?? 1) },
        },
      );
    case "room_not_found":
      return NextResponse.json(
        { error: "No room exists with that code." },
        { status: 404 },
      );
    case "not_joinable":
      return NextResponse.json(
        { error: "This room is no longer accepting players." },
        { status: 409 },
      );
    case "name_taken":
      return NextResponse.json(
        { error: "That display name is already in this room. Choose another." },
        { status: 409 },
      );
    default:
      return NextResponse.json(
        { error: "Could not join this room." },
        { status: 500 },
      );
  }

  publishRoomVersionAfterResponse(supabase, result.room_id!, Date.now());
  return NextResponse.json(
    { playerId: result.player_id, sessionToken: session.token },
    { status: 201 },
  );
}
