import type { PublicPerson } from "@samesay/contracts";
import { useBlocks, useBlockToggle } from "../api/hooks/safety.ts";
import { PEOPLE } from "../api/mock-data.ts";
import { Alert } from "../components/ui/alert.tsx";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { SkeletonList } from "../components/ui/skeleton.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./blocked-screen.module.css";

export const BLOCKED_STATES = ["default", "loading", "empty", "error"] as const;
type BlockedState = (typeof BLOCKED_STATES)[number];

/** The gallery's fixed list. */
const SAMPLE: PublicPerson[] = PEOPLE.slice(1, 2);

function Person({ person }: { person: PublicPerson }) {
  const toggle = useBlockToggle();
  return (
    <li className={styles.row}>
      <Avatar name={person.name} size="sm" />
      <span className={styles.who}>
        <span className={styles.name}>{person.name}</span>
        <span className={styles.handle}>@{person.username}</span>
      </span>
      <Button
        variant="secondary"
        aria-label={`Unblock ${person.name}`}
        loading={toggle.isPending && "Unblocking"}
        onClick={() => {
          toggle.mutate({ userId: person.id, blocked: false });
        }}
      >
        Unblock
      </Button>
    </li>
  );
}

const EMPTY = (
  <EmptyState
    icon="shield"
    title="No one is blocked"
    text="Block someone from the ⋯ menu in their chat. They can't message or call you."
  />
);

/** Settings → Blocked people: who you blocked, with Unblock. */
export function BlockedScreen({ state }: { state?: BlockedState }) {
  const { back } = useNav();
  const blocks = useBlocks();
  const live = !state;
  let body;
  if (state === "loading" || (live && blocks.isPending)) {
    body = <SkeletonList rows={3} label="Loading blocked people" />;
  } else if (state === "error" || (live && blocks.isError)) {
    body = (
      <Alert kind="error">Couldn't load blocked people. Check your connection and try again.</Alert>
    );
  } else {
    const people = state === "empty" ? [] : live ? (blocks.data ?? []) : SAMPLE;
    body =
      people.length === 0 ? (
        EMPTY
      ) : (
        <ul className={styles.list} aria-label="Blocked people">
          {people.map((person) => (
            <Person key={person.id} person={person} />
          ))}
        </ul>
      );
  }
  return (
    <div className={styles.screen}>
      <Header
        title="Blocked people"
        start={<IconButton icon="back" label="Back" tone="plain" onClick={back} />}
      />
      <main className={styles.body}>{body}</main>
    </div>
  );
}
