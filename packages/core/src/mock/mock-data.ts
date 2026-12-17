import type { PublicCall, PublicMessage, PublicPerson } from "@samesay/contracts";
import type { Me } from "@samesay/contracts";

/** Fixed ids so the mock is the same every run. */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/**
 * A new id for anything the mock makes at run time. Counts up from the fixed ids instead of
 * `crypto.randomUUID()`, which React Native's JavaScript engine (Hermes) doesn't have.
 */
let idSeq = 10_000;
export const newMockId = () => id(idSeq++);

export const ME: Me = {
  id: id(1),
  name: "Vikram",
  username: "vikram",
  lang: "en",
  isGuest: false,
  hasVoice: true,
  phone: "+971501234567",
  usernameChangeableAt: null,
  translation: { callSecondsLeft: 3600, chatCharactersLeft: 20000 },
};

export const PEOPLE: PublicPerson[] = [
  { id: id(11), name: "Mexriniso", username: "mexriniso", lang: "uz", lastSeenAt: null },
  { id: id(12), name: "Dad", username: "dad", lang: "uz", lastSeenAt: null },
  { id: id(13), name: "Oydin opa", username: "oydin", lang: "uz", lastSeenAt: null },
  { id: id(14), name: "James", username: "james", lang: "en", lastSeenAt: null },
  { id: id(15), name: "Bobur aka", username: "bobur", lang: "uz", lastSeenAt: null },
  { id: id(16), name: "Nilufar", username: "nilufar", lang: "uz", lastSeenAt: null },
];

/** People you can look up by username but haven't chatted with yet. */
export const STRANGERS: PublicPerson[] = [
  { id: id(17), name: "Zarina", username: "zarina", lang: "uz", lastSeenAt: null },
];

/** Canned Uzbek ⇄ English pairs, so mock translations read naturally. */
export const PHRASES: [en: string, uz: string][] = [
  ["Shall we talk this evening?", "Bugun kechqurun gaplashamizmi?"],
  ["Yes, after dinner. Around eight?", "Ha, kechki ovqatdan keyin. Soat sakkizlarda?"],
  ["Great, I'll wait!", "Zoʻr, kutaman!"],
  ["See you on Sunday!", "Yakshanba kuni koʻrishamiz!"],
  ["Thank you, very good!", "Rahmat, juda yaxshi!"],
  ["How are you?", "Qalaysiz?"],
  ["Thank you!", "Rahmat!"],
];

export const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

let clientSeq = 100;
export const nextClientId = () => id(clientSeq++);

/** A message between me and `other`, with its translation when the languages differ. */
export function mockMessage(
  conversationId: string,
  sender: { id: string; lang: string },
  readerLang: string,
  body: string,
  createdAt: string,
  extra: Partial<PublicMessage> = {},
): PublicMessage {
  const translation = sender.lang === readerLang ? null : translate(body, sender.lang);
  return {
    id: newMockId(),
    conversationId,
    senderId: sender.id,
    clientId: nextClientId(),
    body,
    lang: sender.lang,
    translation,
    translationLang: translation ? readerLang : null,
    translationStatus: translation ? "done" : "none",
    createdAt,
    ...extra,
  };
}

/** Mock translation: a canned phrase when there is one, else the text marked as translated. */
export function translate(text: string, from: string): string {
  const pair = PHRASES.find(([en, uz]) => (from === "en" ? en : uz) === text);
  if (pair) return from === "en" ? pair[1] : pair[0];
  return from === "en" ? `${text} (oʻzbekchada)` : `${text} (in English)`;
}

export function mockCall(
  conversationId: string,
  callerId: string,
  calleeId: string,
  type: "audio" | "video",
  state: PublicCall["state"],
  createdAt: string,
  seconds: number | null = null,
): PublicCall {
  const ended = state !== "ringing" && state !== "accepted";
  return {
    id: newMockId(),
    code: `c-${newMockId().slice(-12)}`,
    conversationId,
    callerId,
    calleeId,
    type,
    state,
    createdAt,
    ringExpiresAt: new Date(Date.parse(createdAt) + 45_000).toISOString(),
    answeredAt: seconds !== null ? createdAt : null,
    callerJoinedAt: null,
    calleeJoinedAt: null,
    endedAt: ended ? createdAt : null,
    seconds,
  };
}
