import * as Haptics from "expo-haptics";

/** Small taps of feedback on key actions (send, answer, end). Never throws. */
export type HapticsPort = {
  tap: () => void;
  success: () => void;
  warning: () => void;
};

export function createHaptics(
  engine: Pick<typeof Haptics, "impactAsync" | "notificationAsync"> = Haptics,
): HapticsPort {
  const quiet = (run: () => Promise<void>) => {
    run().catch(() => undefined);
  };
  return {
    tap: () => {
      quiet(() => engine.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    },
    success: () => {
      quiet(() => engine.notificationAsync(Haptics.NotificationFeedbackType.Success));
    },
    warning: () => {
      quiet(() => engine.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    },
  };
}
