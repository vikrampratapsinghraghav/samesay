import {
  isApiError,
  startingName,
  startingUsername,
  USERNAME_PATTERN,
  useMe,
  useSetUsername,
  useUpdateMe,
} from "@samesay/core";
import { useState } from "react";
import { cleanUsername } from "../model/voice.ts";

/** Name and username as typed (prefilled from your account), and saving them. */
export function useProfileForm(onSaved: () => void) {
  const me = useMe();
  const saveName = useUpdateMe();
  const saveUsername = useSetUsername();
  const [typedName, setName] = useState<string | null>(null);
  const [typedUsername, setUsername] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loaded = me.data;
  const name = typedName ?? startingName(loaded);
  const username = typedUsername ?? startingUsername(loaded);

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (name.trim() !== loaded?.name) await saveName.mutateAsync({ name: name.trim() });
      if (username !== loaded?.username) await saveUsername.mutateAsync(username);
      onSaved();
    } catch (reason) {
      if (isApiError(reason) && reason.status === 409) setTaken(true);
      else setProblem(isApiError(reason) ? reason.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return {
    name,
    setName,
    username,
    setUsername: (value: string) => {
      setUsername(cleanUsername(value));
      setTaken(false);
    },
    // The username can change once every 30 days; until then it shows but can't be edited.
    lockedUntil: loaded?.usernameChangeableAt ? new Date(loaded.usernameChangeableAt) : null,
    ready: name.trim().length > 0 && USERNAME_PATTERN.test(username),
    taken,
    problem,
    busy,
    save: () => void save(),
  };
}
