import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPlayerSession, logSupabaseError } from "@/lib/rooms/session";
import { consumeRateLimit } from "@/lib/rooms/rate-limit";

import {
  BAD_MOON_RISING_RULESET_ID,
  MADNESS_BREWING_RULESET_ID,
  TROUBLE_BREWING_RULESET_ID,
} from "@/lib/games/script-options";

const createRoomSchema = z.object({
  hostName: z.string().trim().min(2).max(24),
  rulesetId: z
    .enum([
      TROUBLE_BREWING_RULESET_ID,
      BAD_MOON_RISING_RULESET_ID,
      MADNESS_BREWING_RULESET_ID,
    ])
    .default(TROUBLE_BREWING_RULESET_ID),
});

function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(
    { length: 6 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
}

export async function POST(request: Request) {
  const parsed = createRoomSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.path[0] === "rulesetId"
            ? "Choose an available script."
            : "Enter a display name between 2 and 24 characters.",
      },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured. Add the URL and service role key to .env.local.",
      },
      { status: 503 },
    );
  }

  const rate = await consumeRateLimit(
    request,
    supabase,
    "create-room",
    10,
    60 * 60,
  );
  if (rate.unavailable)
    return NextResponse.json(
      {
        error:
          "Room creation is temporarily unavailable because rate limiting could not be checked.",
      },
      { status: 503 },
    );
  if (!rate.allowed)
    return NextResponse.json(
      { error: "Too many rooms created. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );

  // Retry rare room-code collisions. Database uniqueness is the final guard.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = makeRoomCode();
    const session = createPlayerSession();
    const { error } = await supabase.rpc("create_room_with_host", {
      p_code: code,
      p_ruleset_id: parsed.data.rulesetId,
      p_host_name: parsed.data.hostName,
      p_session_token_hash: session.tokenHash,
      p_session_expires_at: session.expiresAt,
    });
    // A brand-new room has no subscribers, so there is nothing to broadcast.
    if (!error)
      return NextResponse.json(
        { code, sessionToken: session.token },
        { status: 201 },
      );
    if (error.code !== "23505") {
      logSupabaseError("Room creation failed", error);
      return NextResponse.json(
        {
          error:
            "Room could not be created. Check your Supabase migrations and server logs.",
        },
        { status: 500 },
      );
    }
  }
  return NextResponse.json(
    { error: "Could not allocate a room code. Please try again." },
    { status: 503 },
  );
}
