import { useEffect, useState } from "react";
import { getPlayerSession } from "@/lib/rooms/client-session";

export function useRoomSession(params: Promise<{ code: string }>) {
  // Next 15 provides route params as a promise; unwrap it in an effect-friendly way.
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      const savedToken = getPlayerSession(normalized);
      setToken(savedToken);
      setLoading(Boolean(savedToken));
    });
    return () => {
      active = false;
    };
  }, [params]);

  return { code, token, setToken, loading, setLoading };
}
