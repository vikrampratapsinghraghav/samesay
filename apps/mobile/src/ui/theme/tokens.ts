/**
 * Design tokens: the ONLY place colours, sizes and type live (DESIGN.md). Ported from the
 * Capacitor app's "Warm chat" tokens (app/src/design/tokens.css) with their measured contrast.
 * Spacing is a 4-pt grid; text sizes are iOS points and scale with Dynamic Type.
 */

export type Palette = {
  page: string;
  sheet: string;
  wash: string;
  soft: string;
  line: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentPress: string;
  accentSoft: string;
  onAccent: string;
  errorText: string;
  errorWash: string;
  warnWash: string;
  warnText: string;
  online: string;
  endCall: string;
  callBg: string;
  callControl: string;
  captionBg: string;
  onCall: string;
  avatarInk: string;
  switchOff: string;
  scrim: string;
};

export const LIGHT: Palette = {
  page: "#FFFFFF",
  sheet: "#FFFFFF",
  wash: "#F7F7F8",
  soft: "#F2F3F5",
  line: "#E6E7EB",
  ink: "#16171A",
  ink2: "#4F535C",
  ink3: "#63676F",
  accent: "#D0361F",
  accentPress: "#B42D18",
  accentSoft: "#FCEBE7",
  onAccent: "#FFFFFF",
  errorText: "#9A1B12",
  errorWash: "#FDECEA",
  warnWash: "#FFF4DB",
  warnText: "#6B4A00",
  online: "#22A45D",
  endCall: "#D92D20",
  callBg: "#151413",
  callControl: "rgba(255, 255, 255, 0.16)",
  captionBg: "rgba(0, 0, 0, 0.55)",
  onCall: "#FFFFFF",
  avatarInk: "#3A2F24",
  switchOff: "#C9CBD1",
  scrim: "rgba(0, 0, 0, 0.4)",
};

export const DARK: Palette = {
  ...LIGHT,
  page: "#121214",
  sheet: "#1C1C1F",
  wash: "#121214",
  soft: "#2A2A2E",
  line: "#2C2C31",
  ink: "#F2F2F3",
  ink2: "#B4B6BC",
  ink3: "#9497A0",
  accent: "#FF6A4D",
  accentPress: "#FF8467",
  accentSoft: "#3A1712",
  onAccent: "#1A0A06",
  errorText: "#FFB4A6",
  errorWash: "#3A1712",
  warnWash: "#33290F",
  warnText: "#F5D88A",
  switchOff: "#4A4A50",
};

/** Warm avatar tints, picked by name so a person keeps their colour. */
export const AVATAR_TINTS = ["#FAD9C8", "#F6E3B4", "#D7E8C9", "#CFE3F0", "#E5D5F2", "#F3D1DC"];

export const SPACE = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s7: 32,
  s8: 48,
} as const;

export const RADIUS = {
  bubble: 18,
  bubbleTail: 6,
  control: 14,
  card: 20,
  sheet: 28,
  round: 999,
} as const;

export const SIZE = {
  icon: 24,
  tap: 44,
  iconButton: 44,
  sendButton: 48,
  button: 54,
  input: 54,
  avatarList: 52,
  avatarChat: 36,
  callButton: 64,
  avatarCall: 120,
  pipWidth: 110,
  pipHeight: 160,
  tile: 64,
  iconLarge: 32,
  iconSmall: 16,
  hairline: 1,
} as const;

/** Type scale (size / line height / weight). Matches tokens.css at the 17-pt body size. */
export const TYPE = {
  display: { fontSize: 30, lineHeight: 35, fontWeight: "700" },
  title: { fontSize: 20, lineHeight: 25, fontWeight: "600" },
  name: { fontSize: 17, lineHeight: 22, fontWeight: "600" },
  message: { fontSize: 17, lineHeight: 25, fontWeight: "400" },
  original: { fontSize: 15, lineHeight: 21, fontWeight: "400" },
  secondary: { fontSize: 15, lineHeight: 20, fontWeight: "400" },
  meta: { fontSize: 13, lineHeight: 17, fontWeight: "500" },
  caption: { fontSize: 22, lineHeight: 29, fontWeight: "600" },
} as const;

export type TypeVariant = keyof typeof TYPE;

/** Motion only in answer to a tap. */
export const MOTION = { duration: 200 } as const;

/** Big text sizes stop growing here so layouts hold (Dynamic Type still applies below). */
export const MAX_FONT_SCALE = 1.8;

export function avatarTint(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length] ?? "#FAD9C8";
}
