import { SCREENS } from "./registry.tsx";
import styles from "./gallery.module.css";

/**
 * Dev-only list of every screen and state, for checking and screenshots.
 * /screens lists them; /screens/<name>/<state> shows one full size.
 */
export function ScreenGallery({ path }: { path: string }) {
  const [, , name, state] = path.split("/");
  const screen = SCREENS.find((s) => s.name === name);
  if (screen) {
    const chosen = screen.states.find((s) => s === state) ?? screen.states[0];
    return screen.render(chosen ?? "");
  }
  return (
    <main className={styles.list}>
      <h1>Screens</h1>
      {SCREENS.map((s) => (
        <section key={s.name}>
          <h2>{s.title}</h2>
          <ul>
            {s.states.map((st) => (
              <li key={st}>
                <a href={`/screens/${s.name}/${st}`}>{st}</a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
