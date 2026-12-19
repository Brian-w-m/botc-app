import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { toLobbyResponse, type LobbyViewRow } from "@/lib/rooms/lobby";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

const botSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("add") }),
  z.object({ operation: z.literal("remove"), botPlayerId: z.string().uuid() }),
  z.object({ operation: z.literal("kick"), playerId: z.string().uuid() }),
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  const body = botSchema.safeParse(await request.json().catch(() => null));
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before managing bots." },
      { status: 401 },
    );
  if (!body.success)
    return NextResponse.json(
      { error: "The bot operation is invalid." },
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
    logLabel: "Bot management",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player: host } = loaded.context;
  if (!host.is_host)
    return NextResponse.json(
      { error: "Only the host can manage bots." },
      { status: 403 },
    );

  if (body.data.operation === "kick") {
    const { data: target, error: targetError } = await supabase
      .from("players")
      .select("id, is_host")
      .eq("id", body.data.playerId)
      .eq("room_id", room.id)
      .maybeSingle();
    if (targetError) {
      logSupabaseError("Lobby player lookup before kick failed", targetError);
      return NextResponse.json(
        { error: "Could not find that player." },
        { status: 500 },
      );
    }
    if (!target || target.is_host || target.id === host.id)
      return NextResponse.json(
        { error: "That player cannot be kicked." },
        { status: 400 },
      );
    const { data: kicked, error: kickError } = await supabase.rpc(
      "leave_room_lobby",
      { p_room_id: room.id, p_player_id: target.id },
    );
    if (kickError) {
      logSupabaseError("Lobby player kick failed", kickError);
      return NextResponse.json(
        { error: "Could not kick that player." },
        { status: 500 },
      );
    }
    if (!kicked)
      return NextResponse.json(
        {
          error:
            "Players can only be kicked in the lobby or after the game finishes.",
        },
        { status: 409 },
      );
    publishRoomVersionAfterResponse(supabase, room.id, Date.now());
    const { data: view, error: viewError } = await supabase.rpc(
      "get_lobby_view",
      { p_code: code, p_session_hash: sessionHash },
    );
    if (viewError) logSupabaseError("Lobby view after kick failed", viewError);
    const lobby = view as { status: string; lobby?: LobbyViewRow } | null;
    return NextResponse.json({
      lobby:
        lobby?.status === "ok" && lobby.lobby
          ? toLobbyResponse(lobby.lobby)
          : null,
    });
  }

  const { data, error } = await supabase.rpc("manage_lobby_bot", {
    p_room_id: room.id,
    p_host_player_id: host.id,
    p_operation: body.data.operation,
    p_bot_player_id:
      body.data.operation === "remove" ? body.data.botPlayerId : null,
  });
  if (error) {
    if (error.code === "42501")
      return NextResponse.json(
        { error: "Only the host can manage bots." },
        { status: 403 },
      );
    if (error.code === "P0001" && error.message === "ROOM_NOT_IN_LOBBY") {
      if (room.status === "finished")
        return NextResponse.json(
          {
            error:
              "Post-game bot changes are not enabled in your Supabase database yet. Apply supabase/migrations/0006_post_game_lobby.sql, then try again.",
          },
          { status: 409 },
        );
      return NextResponse.json(
        {
          error:
            "Bots can only be changed in the lobby or after the game finishes.",
        },
        { status: 409 },
      );
    }
    if (error.code === "P0001" && error.message === "ROOM_FULL")
      return NextResponse.json(
        { error: "The table already has the maximum of 15 players." },
        { status: 409 },
      );
    if (error.code === "P0001" && error.message === "BOT_NOT_FOUND")
      return NextResponse.json(
        { error: "That bot is no longer in this lobby." },
        { status: 404 },
      );
    logSupabaseError("Bot operation failed", error);
    return NextResponse.json(
      {
        error:
          "Could not update the bot seats. Check that migration 0004 has been applied.",
      },
      { status: 500 },
    );
  }
  publishRoomVersionAfterResponse(supabase, room.id, Date.now());
  const result = Array.isArray(data) ? data[0] : null;

  // Return the updated lobby so the client can skip its own refetch. If this
  // read fails the client falls back to refreshing.
  const { data: view, error: viewError } = await supabase.rpc(
    "get_lobby_view",
    { p_code: code, p_session_hash: sessionHash },
  );
  if (viewError)
    logSupabaseError("Lobby view after bot change failed", viewError);
  const lobby = view as { status: string; lobby?: LobbyViewRow } | null;
  return NextResponse.json({
    bot: result ?? null,
    lobby:
      lobby?.status === "ok" && lobby.lobby
        ? toLobbyResponse(lobby.lobby)
        : null,
  });
}
