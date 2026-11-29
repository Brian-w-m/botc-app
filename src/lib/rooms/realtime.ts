import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logSupabaseError } from "@/lib/rooms/session";

/** Broadcast only a revision signal; clients refetch authorized state over HTTP. */
export async function publishRoomVersion(
  supabase: SupabaseClient,
  roomId: string,
  revision: number,
) {
  const channel = supabase.channel(`room:${roomId}`);
  try {
    const result = await channel.httpSend(
      "room_state_changed",
      { revision },
      { timeout: 1500 },
    );
    if (!result.success)
      console.warn("Room version broadcast was not confirmed", {
        roomId,
        status: result.status,
        error: result.error,
      });
  } catch (cause) {
    if (cause && typeof cause === "object" && "message" in cause) {
      logSupabaseError(
        "Room version broadcast failed",
        cause as {
          message: string;
          code?: string;
          details?: string | null;
          hint?: string | null;
        },
      );
    } else {
      console.warn("Room version broadcast failed", { roomId });
    }
  } finally {
    await supabase.removeChannel(channel);
  }
}

/**
 * Broadcast after the response has been sent. The broadcast waits for a
 * Realtime acknowledgement, so awaiting it inline delayed every mutation.
 */
export function publishRoomVersionAfterResponse(
  supabase: SupabaseClient,
  roomId: string,
  revision: number,
) {
  after(() => publishRoomVersion(supabase, roomId, revision));
}
