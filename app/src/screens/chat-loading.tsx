import { SkeletonBar } from "../components/ui/skeleton.tsx";
import styles from "./chat-screen.module.css";

const SKELETON_BUBBLES = [
  { side: "theirs", widths: ["90%", "55%"] },
  { side: "mine", widths: ["80%"] },
  { side: "theirs", widths: ["70%"] },
  { side: "mine", widths: ["95%", "60%"] },
] as const;

/** History loading: bubble-shaped grey bars in the bubbles' place, no spinner (SPEC 4.18). */
export function LoadingHistory() {
  return (
    <div role="status" aria-label="Loading messages" className={styles.loading}>
      {SKELETON_BUBBLES.map(({ side, widths }, i) => (
        <div key={i} className={side === "mine" ? styles.skeletonMine : styles.skeletonTheirs}>
          {widths.map((width) => (
            <SkeletonBar key={width} width={width} />
          ))}
        </div>
      ))}
    </div>
  );
}
