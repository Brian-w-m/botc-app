import { useEffect, useState } from "react";

export function useCountdown(deadline: number | null | undefined) {
  const [clockNow, setClockNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    setClockNow(Date.now());
    const timer = window.setInterval(() => setClockNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [deadline]);

  return deadline ? Math.max(0, Math.ceil((deadline - clockNow) / 1000)) : 0;
}
