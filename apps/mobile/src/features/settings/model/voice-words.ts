/** Your voice in Settings: how far along it is, in plain words. */
export function voiceWords(status: "processing" | "ready" | "failed" | null | undefined): string {
  switch (status) {
    case "ready":
      return "Your voice";
    case "processing":
      return "Voice being made…";
    case "failed":
      return "Voice didn't work, record again";
    default:
      return "Standard voice";
  }
}
