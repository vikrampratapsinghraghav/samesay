import { useEffect, useState } from "react";

/** Seconds left, counting down once a second from `start` to 0; `restart` starts again. */
export function useCountdown(start: number) {
  const [left, setLeft] = useState(start);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => {
      setLeft((s) => s - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [left]);
  return {
    left,
    restart: () => {
      setLeft(start);
    },
  };
}
