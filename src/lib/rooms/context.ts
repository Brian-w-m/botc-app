import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GamePhase, JsonValue } from "@/domain/game/types";
import { logSupabaseError } from "@/lib/rooms/session";
import { rateLimitBucketKey } from "@/lib/rooms/rate-limit";

export type ContextPlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_ready: boolean;
  is_bot: boolean;
};

export type ContextGame = {
  id: string;
  ruleset_id: string;
  ruleset_version: string;
  phase: GamePhase;
  day_number: number;
  version: number;
  public_state: JsonValue;
  secret_state: JsonValue;
  random_seed: string;
};

export type ActivePlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_bot: boolean;
};

export type RoomContext = {
  room: { id: string; code: string; status: string; ruleset_id?: string };
  player: ContextPlayer;
  game: ContextGame | null;
  /** Active seats in roster seating order; only loaded with `includePlayers`. */
  players: ActivePlayer[];
  /** Whether `commandId` already has a game event (idempotent replay). */
  commandSeen: boolean;
};

type LoadRoomContextOptions = {
  code: string;
  sessionHash: string;
  includeGame?: boolean;
  includePlayers?: boolean;
  commandId?: string;
  rateLimit?: {
    request: Request;
    scope: string;
    limit: number;
    windowSeconds: number;
    message: string;
  };
  unauthorizedMessage: string;
  logLabel: string;
};

type RawContext = {
  rate_limited?: boolean;
  retry_after_seconds?: number;
  room?: RoomContext["room"] | null;
  player?: ContextPlayer | null;
  game?: ContextGame;
  players?: ActivePlayer[];
  command_seen?: boolean;
};

/**
 * Loads the room, the caller's seat and (optionally) the game in a single
 * database round trip via the `load_room_context` RPC. Returns either the
 * context or a ready-made error response.
 */
export async function loadRoomContext(
  supabase: SupabaseClient,
  options: LoadRoomContextOptions,
): Promise<
  { ok: true; context: RoomContext } | { ok: false; response: NextResponse }
> {
  const { data, error } = await supabase.rpc("load_room_context", {
    p_code: options.code,
    p_session_hash: options.sessionHash,
    p_include_game: options.includeGame ?? false,
    p_include_players: options.includePlayers ?? false,
    p_command_id: options.commandId ?? null,
    p_rate_bucket: options.rateLimit
      ? rateLimitBucketKey(options.rateLimit.request, options.rateLimit.scope)
      : null,
    p_rate_limit: options.rateLimit?.limit ?? null,
    p_rate_window: options.rateLimit?.windowSeconds ?? null,
  });
  if (error) {
    logSupabaseError(`${options.logLabel}: room context lookup failed`, error);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Could not load the room." },
        { status: 500 },
      ),
    };
  }

  const raw = (data ?? {}) as RawContext;
  if (raw.rate_limited) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: options.rateLimit?.message ?? "Too many requests." },
        {
          status: 429,
          headers: { "Retry-After": String(raw.retry_after_seconds ?? 1) },
        },
      ),
    };
  }
  if (!raw.room) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "This room no longer exists." },
        { status: 404 },
      ),
    };
  }
  if (!raw.player) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: options.unauthorizedMessage },
        { status: 401 },
      ),
    };
  }
  return {
    ok: true,
    context: {
      room: raw.room,
      player: raw.player,
      game: raw.game ?? null,
      players: raw.players ?? [],
      commandSeen: raw.command_seen === true,
    },
  };
}
