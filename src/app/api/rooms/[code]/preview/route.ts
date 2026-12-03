import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logSupabaseError } from "@/lib/rooms/session";
import { consumeRateLimit } from "@/lib/rooms/rate-limit";

import { getScriptOption } from "@/lib/games/script-options";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    return NextResponse.json(
      { error: "Check the six-character room code." },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Table details are unavailable right now." },
      { status: 503 },
    );
  }

  const rateLimit = await consumeRateLimit(
    request,
    supabase,
    "room-preview",
    30,
    10 * 60,
  );
  if (rateLimit.unavailable) {
    return NextResponse.json(
      { error: "Table details are unavailable right now." },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many table lookups. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, status, host_display_name, ruleset_id")
    .eq("code", code)
    .maybeSingle();
  if (roomError) {
    logSupabaseError("Public room preview failed", roomError);
    return NextResponse.json(
      { error: "Table details are unavailable right now." },
      { status: 503 },
    );
  }
  if (!room) {
    return NextResponse.json(
      { error: "No table has that code. Check with your group." },
      { status: 404 },
    );
  }

  const { count, error: countError } = await supabase
    .from("players")
    .select("id", { count: "exact", head: true })
    .eq("room_id", room.id)
    .is("session_revoked_at", null)
    .gt("session_expires_at", new Date().toISOString());
  if (countError) {
    logSupabaseError("Public room count failed", countError);
    return NextResponse.json(
      { error: "Table details are unavailable right now." },
      { status: 503 },
    );
  }

  return NextResponse.json(
    {
      script: getScriptOption(room.ruleset_id).name,
      hostName: room.host_display_name,
      playerCount: count ?? 0,
      status:
        room.status === "in_progress"
          ? "in_progress"
          : room.status === "finished"
            ? "finished"
            : "gathering",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
