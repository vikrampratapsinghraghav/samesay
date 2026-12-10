import { useState } from "react";
import {
  useConversations,
  useOpenConversation,
  usePerson,
  usePersonByPhone,
} from "../api/hooks/chats.ts";
import { useMe } from "../api/hooks/me.ts";
import { Alert } from "../components/ui/alert.tsx";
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
import { phoneSearch } from "../lib/phone.ts";
import { useSettled } from "../lib/use-settled.ts";
import { isApiError } from "../api/errors.ts";
import { useNav } from "../lib/nav.tsx";
import styles from "./new-chat-screen.module.css";

export const NEW_CHAT_STATES = [
  "default",
  "no-results",
  "invite-copied",
  "loading",
  "error",
] as const;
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

const CONTACTS_FAILED = "Couldn't load your contacts. Check your connection and try again.";

type OnError = (message: string) => void;

function ContactRow({ contact, onError }: { contact: Contact; onError?: OnError | undefined }) {
  const { go } = useNav();
  const openConversation = useOpenConversation();
  const open = () => {
    const { username } = contact;
    if (!username) {
      go({ screen: "chat" }, { replace: true });
      return;
    }
    openConversation.mutate(username, {
      onSuccess: ({ conversationId }) => {
        go({ screen: "chat", params: { conversationId } }, { replace: true });
      },
      onError: (error) => {
        onError?.(error.message || "Couldn't open the chat. Try again.");
      },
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

function Contacts({
  query,
  contacts,
  onError,
}: {
  query: string;
  contacts: Contact[];
  onError?: OnError;
}) {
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
          <ContactRow key={contact.name} contact={contact} onError={onError} />
        ))}
      </ul>
    </>
  );
}

/** Whoever has the phone number typed in the search box, or a way to invite them. */
function PhoneResult({ e164, onError }: { e164: string; onError: OnError }) {
  const found = usePersonByPhone(e164);
  if (found.isPending) return <SkeletonList rows={1} label="Looking up the number" />;
  const person = found.data;
  // Only a 404 means "not on Samesay"; offline, busy or rate-limited says so instead.
  if (found.isError && !(isApiError(found.error) && found.error.status === 404)) {
    return (
      <Alert kind="error" className={styles.alert}>
        {isApiError(found.error) && found.error.status === 429
          ? "Too many number searches. Try again in a while."
          : "Couldn't look up that number. Check your connection and try again."}
      </Alert>
    );
  }
  if (!person) {
    return (
      <EmptyState
        icon="search"
        title="No one with that number on Samesay yet"
        text="Invite them, and they'll read your messages in their language."
        action={<Button icon="person-plus">Invite them</Button>}
      />
    );
  }
  const contact = {
    name: person.name,
    username: person.username,
    reads: languageName(person.lang),
  };
  return <Contacts query="" contacts={[contact]} onError={onError} />;
}

/** People you chat with, plus whoever has exactly the username or phone number typed. */
function LiveContacts({ query }: { query: string }) {
  const chats = useConversations();
  const me = useMe();
  const typedPhone = phoneSearch(query, me.data?.phone ?? null);
  // Look a number up once typing pauses, not for every digit on the way.
  const phone = useSettled(typedPhone, 400);
  const lookup = usePerson(typedPhone ? "" : query.trim().toLowerCase());
  const [openError, setOpenError] = useState<string | null>(null);
  if (typedPhone) {
    return (
      <>
        {openError && (
          <Alert kind="error" className={styles.alert}>
            {openError}
          </Alert>
        )}
        {phone === typedPhone ? (
          <PhoneResult e164={phone} onError={setOpenError} />
        ) : (
          <SkeletonList rows={1} label="Looking up the number" />
        )}
      </>
    );
  }
  if (chats.isPending) return <SkeletonList rows={4} label="Loading contacts" />;
  if (chats.isError)
    return (
      <Alert kind="error" className={styles.alert}>
        {CONTACTS_FAILED}
      </Alert>
    );
  const known: Contact[] = chats.data.map((c) => ({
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
  return (
    <>
      {openError && (
        <Alert kind="error" className={styles.alert}>
          {openError}
        </Alert>
      )}
      <Contacts query={lookup.isFetching ? "" : query} contacts={contacts} onError={setOpenError} />
    </>
  );
}

/** New chat (SPEC 5): search, invite by link, and contacts on Samesay with the language they read. */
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
          placeholder="Name, username or phone number"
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
        ) : state === "error" ? (
          <Alert kind="error" className={styles.alert}>
            {CONTACTS_FAILED}
          </Alert>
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
