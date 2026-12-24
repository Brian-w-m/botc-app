import { useEffect, useState } from "react";
import type { GameRead } from "@/hooks/useGame";
import { roomRequest } from "@/lib/rooms/room-request";

type Options = {
  code: string;
  token: string;
  gameRead: GameRead | null;
  settleCommand: (result: {
    version?: unknown;
    snapshot?: GameRead;
  }) => Promise<GameRead | null>;
};

export function useBotTurns({ code, token, gameRead, settleCommand }: Options) {
  const [botTurnError, setBotTurnError] = useState("");

  useEffect(() => {
    if (!token || !code || !gameRead?.isHost || !gameRead.botActionPending)
      return;
    const controller = new AbortController();
    let inFlight = false;
    const timer = window.setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await roomRequest(code, token, "/game/bots/advance", {
          method: "POST",
          signal: controller.signal,
        });
        const result = await response.json();
        if (response.status === 409 && result.stale) {
          await settleCommand(result);
          return;
        }
        if (!response.ok)
          throw new Error(result.error ?? "Could not advance the bot turn.");
        setBotTurnError("");
        if (result.advanced) await settleCommand(result);
      } catch (cause) {
        if (!controller.signal.aborted)
          setBotTurnError(
            cause instanceof Error
              ? cause.message
              : "Could not advance the bot turn.",
          );
      } finally {
        inFlight = false;
      }
    }, 1000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [
    code,
    gameRead?.botActionPending,
    gameRead?.isHost,
    settleCommand,
    token,
  ]);

  return botTurnError;
}
