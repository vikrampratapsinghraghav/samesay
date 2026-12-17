import { useEffect, useState } from "react";

/** Seconds since `from`, ticking once a second (null while there's no start yet). */
export function useElapsed(from: string | null, now: () => number = Date.now): number | null {
  const [time, setTime] = useState(now);
  useEffect(() => {
    if (!from) return;
    const timer = setInterval(() => {
      setTime(now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [from, now]);
  return from ? Math.max(0, Math.floor((time - Date.parse(from)) / 1000)) : null;
}
