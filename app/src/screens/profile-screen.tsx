import { useState, type SyntheticEvent } from "react";
import type { Me } from "@samesay/contracts";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { Input } from "../components/ui/input.tsx";
import { isApiError } from "../api/errors.ts";
import { useMe, useSetUsername, useUpdateMe } from "../api/hooks/me.ts";
import { useNav } from "../lib/nav.tsx";
import form from "./form-screen.module.css";

export const PROFILE_STATES = ["default", "taken"] as const;
type ProfileState = (typeof PROFILE_STATES)[number];

const USERNAME = /^[a-z0-9_]{3,30}$/;
const TAKEN = "That username is taken. Try another.";
/** New accounts start as "Guest" with "u" + hex: show those as empty boxes to fill in. */
const PLACEHOLDER_USERNAME = /^u[0-9a-f]{12,}$/;

const startingName = (me: Me | undefined) => (me && me.name !== "Guest" ? me.name : "");
const startingUsername = (me: Me | undefined) =>
  me && !PLACEHOLDER_USERNAME.test(me.username) ? me.username : "";

/** Name and username, step 1 of 2: your family sees the name and finds you by the username. */
export function ProfileScreen({ state }: { state?: ProfileState }) {
  const { go, back, route } = useNav();
  // From Settings it edits and returns; after sign-in it is step 1 of 2.
  const editing = route.params?.from === "settings";
  const me = useMe();
  const saveName = useUpdateMe();
  const saveUsername = useSetUsername();
  const live = !state;
  // null until typed in: shows what the account already has.
  const [typedName, setName] = useState<string | null>(live ? null : "Vikram");
  const [typedUsername, setUsername] = useState<string | null>(
    live ? null : state === "taken" ? "dad" : "vikram",
  );
  const [error, setError] = useState<string | null>(state === "taken" ? TAKEN : null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loaded = me.data;
  const name = typedName ?? startingName(loaded);
  const username = typedUsername ?? startingUsername(loaded);

  // The username can change once every 30 days; until then it shows, but can't be edited.
  const lockedUntil = loaded?.usernameChangeableAt ? new Date(loaded.usernameChangeableAt) : null;
  const ready = name.trim().length > 0 && USERNAME.test(username);

  const save = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!live) {
      go({ screen: "setup" });
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      if (name.trim() !== loaded?.name) await saveName.mutateAsync({ name: name.trim() });
      if (username !== loaded?.username) await saveUsername.mutateAsync(username);
      if (editing) back();
      else go({ screen: "setup" }, { replace: true });
    } catch (reason) {
      if (isApiError(reason) && reason.status === 409) setError(TAKEN);
      else setProblem(isApiError(reason) ? reason.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={form.screen}>
      <Header
        title={editing ? "Profile" : "Set up"}
        // After sign-in there's no going back to the code screen: you're already in.
        start={editing ? <IconButton icon="back" label="Back" onClick={back} /> : undefined}
        end={editing ? undefined : <span>1 of 2</span>}
      />
      <form className={form.body} onSubmit={(e) => void save(e)} noValidate>
        <Field label="Your name" hint="We'll show this to your family.">
          {(control) => (
            <Input
              {...control}
              value={name}
              maxLength={40}
              autoComplete="name"
              onChange={(e) => {
                setName(e.target.value);
              }}
            />
          )}
        </Field>
        <Field
          label="Username"
          hint={
            lockedUntil
              ? `You can change it again on ${lockedUntil.toLocaleDateString()}.`
              : "Family can find you by this. Letters, numbers and _."
          }
          error={error ?? undefined}
        >
          {(control) => (
            <Input
              {...control}
              value={username}
              readOnly={lockedUntil !== null}
              maxLength={30}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                setError(null);
              }}
            />
          )}
        </Field>
        {problem && <Alert kind="error">{problem}</Alert>}
        <div className={form.actions}>
          <Button block type="submit" disabled={!ready} loading={busy && "Saving…"}>
            {editing ? "Save" : "Continue"}
          </Button>
        </div>
      </form>
    </div>
  );
}
