const DAY = 86_400_000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "09:25" today, "Yesterday", "Mon" this week, else "12 Nov" (SPEC 6 dates). */
export function listTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return clockTime(iso);
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString("en-GB", { weekday: "short" });
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "Today", "Yesterday", "12 Nov": the date chip above a day's messages. */
export function dayLabel(iso: string, now = new Date()): string {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export const clockTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** 75 → "1:15", for call timers. */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m)}:${String(s % 60).padStart(2, "0")}`;
}

/** "last seen just now", "last seen 09:12", "last seen yesterday", "last seen 12 Nov". */
export function lastSeen(iso: string, now = new Date()): string {
  if (now.getTime() - Date.parse(iso) < 2 * 60_000) return "last seen just now";
  const day = dayLabel(iso, now);
  if (day === "Today") return `last seen ${clockTime(iso)}`;
  return `last seen ${day === "Yesterday" ? "yesterday" : day}`;
}
