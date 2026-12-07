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
