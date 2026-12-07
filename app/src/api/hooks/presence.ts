/** Who is online. */
import { useEffect, useState } from "react";
import { useServices } from "../provider.tsx";

/** Who is online now (Realtime presence), by user id. */
export function useOnlinePeople(): ReadonlySet<string> {
  const { live } = useServices();
  const [online, setOnline] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => live.onOnline(setOnline), [live]);
  return online;
}

/** Stays in the "online" presence channel while mounted, so others see the green dot. */
export function useStayOnline() {
  const { live } = useServices();
  useEffect(
    () =>
      live.onOnline(() => {
        // Joining is the point; screens read who is online with useOnlinePeople.
      }),
    [live],
  );
}
