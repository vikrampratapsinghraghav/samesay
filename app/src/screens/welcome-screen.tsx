import { AppTile, AppTiles } from "../components/ui/app-tile.tsx";
import { Button } from "../components/ui/button.tsx";
import { HeroDemo } from "../components/ui/hero-demo.tsx";
import { Logo } from "../components/ui/logo.tsx";
import styles from "./welcome-screen.module.css";
import { useNav } from "../lib/nav.tsx";

export const WELCOME_STATES = ["default"] as const;

/**
 * First screen (SPEC 4.20). The hero animation turns into a still picture with
 * reduced motion, and shrinks on short phones; both are handled in CSS.
 */
export function WelcomeScreen() {
  const { go } = useNav();
  const signIn = () => {
    go({ screen: "sign-in" });
  };
  return (
    <main className={styles.welcome}>
      <div className={styles.logo}>
        <Logo />
      </div>
      <HeroDemo className={styles.hero} />
      <h1 className={styles.title}>Talk in your language. They hear theirs.</h1>
      <p className={styles.lead}>Messages and calls, translated as you go, in your own voice.</p>
      <AppTiles className={styles.tiles}>
        <AppTile feature="chat" label="Chat" />
        <AppTile feature="call" label="Call" />
        <AppTile feature="voice" label="Your voice" />
      </AppTiles>
      <div className={styles.actions}>
        <Button block onClick={signIn}>
          Get started
        </Button>
        <Button block variant="quiet" onClick={signIn}>
          I have an account
        </Button>
      </div>
    </main>
  );
}
