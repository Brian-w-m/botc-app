import { useEffect, useState } from "react";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";

export function useRoomRealtime(
  roomId: string | undefined,
  token: string,
  refresh: () => Promise<unknown>,
) {
  const [realtimeLive, setRealtimeLive] = useState(false);

  useEffect(() => {
    const client = getBrowserSupabaseClient();
    if (!roomId || !client || !token) return;
    const channel = client
      .channel(`room:${roomId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "room_state_changed" }, () => {
        void refresh();
      })
      .subscribe((status) => setRealtimeLive(status === "SUBSCRIBED"));
    return () => {
      setRealtimeLive(false);
      void client.removeChannel(channel);
    };
  }, [roomId, refresh, token]);

  return realtimeLive;
}
