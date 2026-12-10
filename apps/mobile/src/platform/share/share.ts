import { Share } from "react-native";

/** The iPhone share sheet (Messages, WhatsApp…). Resolves when it closes; never throws. */
export type SharePort = { share: (message: string) => Promise<void> };

export function createShare(engine: Pick<typeof Share, "share"> = Share): SharePort {
  return {
    share: async (message) => {
      try {
        await engine.share({ message });
      } catch {
        // Closing the sheet or an unavailable target changes nothing.
      }
    },
  };
}
