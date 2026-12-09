import { useEffect, useRef } from "react";
import type { CallRoom } from "./call-media.ts";

/**
 * Your camera (`local`, muted so you don't hear yourself) or theirs (`remote`).
 * `on` re-attaches when the camera comes back, since a restarted camera is a new track.
 */
export function RoomVideo({
  room,
  who,
  on,
  className,
  label,
}: {
  room: CallRoom | null;
  who: "local" | "remote";
  on: boolean;
  className?: string | undefined;
  label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!room || !element || !on) return;
    return room.showVideo(who, element);
  }, [room, who, on]);
  return (
    <video
      ref={ref}
      className={className}
      autoPlay
      playsInline
      muted={who === "local"}
      aria-label={label}
    />
  );
}
