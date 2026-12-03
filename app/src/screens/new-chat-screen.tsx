import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useConversations } from "../api/hooks.ts";
import { useServices } from "../api/provider.tsx";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { Input } from "../components/ui/input.tsx";
import { SkeletonList } from "../components/ui/skeleton.tsx";
import { Toast } from "../components/ui/toast.tsx";
import { Icon } from "../design/icon.tsx";
import { languageName } from "../lib/languages.ts";
import { useNav } from "../lib/nav.tsx";
import styles from "./new-chat-screen.module.css";

export const NEW_CHAT_STATES = ["default", "no-results", "invite-copied", "loading"] as const;
export type NewChatState = (typeof NEW_CHAT_STATES)[number];

type Contact = { name: string; reads: string; online?: boolean; username?: string };

const CONTACTS: Contact[] = [
  { name: "Mexriniso", reads: "Oʻzbekcha", online: true },
  { name: "Dad", reads: "Oʻzbekcha" },
  { name: "James", reads: "English" },
];

const NO_RESULTS_QUERY = "Zarina";

/** pinned: shown for the gallery state; timed: after a tap, gone after 3s. */
type ToastMode = "pinned" | "timed" | null;

function InviteRow({ onInvite }: { onInvite: () => void }) {
  return (
    <button type="button" className={styles.row} onClick={onInvite}>
      <span className={styles.actionIcon}>
        <Icon name="person-plus" size={24} />
      </span>
      <span className={styles.body}>
        <span className={styles.name}>Invite to Samesay</span>
        <span className={styles.sub}>Send a link by text</span>
      </span>
      <Icon name="next" size={20} className={styles.caret} />
    </button>
  );
}

function ContactRow({ contact }: { contact: Contact }) {
  const { go } = useNav();
  const { api } = useServices();
  const open = () => {
    const { username } = contact;
    if (!username) {
      go({ screen: "chat" }, { replace: true });
      return;
    }
    void api.openConversation(username).then(({ conversationId }) => {
      go({ screen: "chat", params: { conversationId } }, { replace: true });
    });
  };
  return (
    <li>
      <button type="button" className={styles.row} onClick={open}>
        <Avatar name={contact.name} online={contact.online ?? false} />
        <span className={styles.body}>
          <span className={styles.name}>
            {contact.name}
            {contact.online && <span className="visually-hidden">, online</span>}
          </span>
          <span className={styles.sub}>Reads {contact.reads}</span>
        </span>
      </button>
    </li>
  );
}

function Contacts({ query, contacts }: { query: string; contacts: Contact[] }) {
  const needle = query.trim().toLocaleLowerCase();
  const found = contacts.filter(
    (c) => c.name.toLocaleLowerCase().includes(needle) || c.username?.includes(needle),
  );
  if (found.length === 0) {
    const who = query.trim();
    return (
      <EmptyState
        icon="search"
        title={`No one called ${who} on Samesay yet`}
        text="Invite them, and they'll read your messages in their language."
        action={<Button icon="person-plus">Invite {who}</Button>}
      />
    );
  }
  return (
    <>
      <h2 className={styles.group}>On Samesay</h2>
      <ul className={styles.list} aria-label="On Samesay">
        {found.map((contact) => (
          <ContactRow key={contact.name} contact={contact} />
        ))}
      </ul>
    </>
  );
}

/** New chat (SPEC 5): search, invite by link, and contacts on Samesay with the language they read. */
const USERNAME = /^[a-z0-9_]{3,30}$/;

/** People you chat with, plus whoever has exactly the username typed (there's no search API). */
function LiveContacts({ query }: { query: string }) {
  const { api } = useServices();
  const chats = useConversations();
  const typed = query.trim().toLowerCase();
  const lookup = useQuery({
    queryKey: ["person", typed],
    queryFn: () => api.getPerson(typed),
    enabled: USERNAME.test(typed),
    retry: false,
  });
  if (chats.isPending) return <SkeletonList rows={4} label="Loading contacts" />;
  const known: Contact[] = (chats.data ?? []).map((c) => ({
    name: c.other.name,
    username: c.other.username,
    reads: languageName(c.other.lang),
  }));
  const person = lookup.data;
  const contacts =
    person && !known.some((c) => c.username === person.username)
      ? [
          ...known,
          { name: person.name, username: person.username, reads: languageName(person.lang) },
        ]
      : known;
  return <Contacts query={lookup.isFetching ? "" : query} contacts={contacts} />;
}

export function NewChatScreen({ state }: { state?: NewChatState }) {
  const { back } = useNav();
  const [query, setQuery] = useState(state === "no-results" ? NO_RESULTS_QUERY : "");
  const [toast, setToast] = useState<ToastMode>(state === "invite-copied" ? "pinned" : null);

  return (
    <main className={styles.screen}>
      <Header title="New chat" start={<IconButton icon="x" label="Close" onClick={back} />} />
      <div className={styles.search}>
        <Input
          variant="search"
          aria-label="Search contacts"
          placeholder={state ? "Name or phone number" : "Name or username"}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </div>
      <div className={styles.scroll}>
        <div className={styles.invite}>
          <InviteRow
            onInvite={() => {
              setToast("timed");
            }}
          />
        </div>
        {!state ? (
          <LiveContacts query={query} />
        ) : state === "loading" ? (
          <SkeletonList rows={4} label="Loading contacts" />
        ) : (
          <Contacts query={query} contacts={CONTACTS} />
        )}
      </div>
      {toast && (
        <Toast
          message="Invite link copied"
          {...(toast === "timed"
            ? {
                onDone: () => {
                  setToast(null);
                },
              }
            : {})}
        />
      )}
    </main>
  );
}
