import { useEffect, useState } from "react";
import { usePorts } from "../ports.tsx";

/** Whether the phone is online right now; true until the phone says otherwise. */
export function useOnline(): boolean {
  const { network } = usePorts();
  const [online, setOnline] = useState(true);
  useEffect(() => network.onChange(setOnline), [network]);
  return online;
}
