import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { useNav } from "../lib/nav.tsx";
import { SCREENS } from "./registry.tsx";
import styles from "./gallery.module.css";

/** Every screen and state, one tap each, so loading, empty and error states can be seen on a phone. */
export function ScreenGallery() {
  const { go, back } = useNav();
  return (
    <div className={styles.page}>
      <Header title="All screens" start={<IconButton icon="back" label="Back" onClick={back} />} />
      <main className={styles.list}>
        {SCREENS.map((s) => (
          <section key={s.name}>
            <h2>{s.title}</h2>
            <ul>
              {s.states.map((state) => (
                <li key={state}>
                  <button
                    type="button"
                    onClick={() => {
                      go({ screen: s.name, state });
                    }}
                  >
                    {state}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
