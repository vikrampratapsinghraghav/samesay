import { useState } from "react";
import { Alert } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ChatHeader } from "../../components/ui/chat-header.tsx";
import { EmptyState } from "../../components/ui/empty-state.tsx";
import { Header } from "../../components/ui/header.tsx";
import { IconButton } from "../../components/ui/icon-button.tsx";
import { OfflineBar } from "../../components/ui/offline-bar.tsx";
import { Sheet } from "../../components/ui/sheet.tsx";
import { TabBar } from "../../components/ui/tab-bar.tsx";
import { Toast } from "../../components/ui/toast.tsx";
import styles from "./section.module.css";

/** Headers, tab bar, sheet, alerts, empty state. */
export function LayoutSection() {
  const [tab, setTab] = useState<"chats" | "calls" | "settings">("chats");
  return (
    <section className={styles.section}>
      <h2>Layout</h2>
      <div className={styles.item}>
        <h3>Header · Chat header</h3>
        <div className={styles.frame}>
          <Header
            title="Chats"
            start={<IconButton icon="search" label="Search" />}
            end={<IconButton icon="compose" label="New chat" />}
          />
        </div>
        <div className={styles.frame}>
          <ChatHeader name="Mexriniso" status="online" online />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Tab bar</h3>
        <div className={styles.frame}>
          <TabBar current={tab} onNavigate={setTab} />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Alerts · Offline bar · Toast</h3>
        <Alert kind="error">That code didn't work. Check the text and try again.</Alert>
        <Alert kind="info">Your messages are only shared with the people in the chat.</Alert>
        <OfflineBar />
        <OfflineBar message="Reconnecting…" />
        <Toast message="Invite link copied" inline />
      </div>
      <div className={styles.item}>
        <h3>Empty state</h3>
        <div className={styles.frame}>
          <EmptyState
            icon="chat"
            title="No chats yet"
            text="Invite someone in your family. They'll read your messages in their language."
            action={<Button icon="person-plus">Invite someone</Button>}
          />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Sheet</h3>
        <div className={`${styles.frame ?? ""} ${styles.sheetFrame ?? ""}`}>
          <Sheet title="Sign out?" onClose={() => undefined} contained>
            <p>You'll need your phone number to sign back in.</p>
            <Button block variant="quiet">
              Cancel
            </Button>
          </Sheet>
        </div>
      </div>
    </section>
  );
}
