import { BasicsSection } from "./sections/basics-section.tsx";
import { CallsSection } from "./sections/calls-section.tsx";
import { ChatSection } from "./sections/chat-section.tsx";
import { FormsSection } from "./sections/forms-section.tsx";
import { FoundationsSection } from "./sections/foundations-section.tsx";
import { LayoutSection } from "./sections/layout-section.tsx";
import styles from "./design-page.module.css";

function AllSections() {
  return (
    <>
      <FoundationsSection />
      <BasicsSection />
      <FormsSection />
      <LayoutSection />
      <ChatSection />
      <CallsSection />
    </>
  );
}

/** Dev-only living copy of design-system.html: every component, light and dark. */
export function DesignPage() {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>Warm chat components</h1>
        <p>Every component in light and dark. Source of truth: docs/design/warm-chat/SPEC.md.</p>
      </header>
      <div className={styles.columns}>
        <div data-theme="light" className={styles.column} aria-label="Light">
          <AllSections />
        </div>
        <div data-theme="dark" className={styles.column} aria-label="Dark">
          <AllSections />
        </div>
      </div>
    </main>
  );
}
