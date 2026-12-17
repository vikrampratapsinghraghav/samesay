/** React Query cache keys, shared by every hook. */

export const keys = {
  me: ["me"] as const,
  features: ["features"] as const,
  voice: ["voice"] as const,
  blocks: ["blocks"] as const,
  conversations: ["conversations"] as const,
  calls: ["calls"] as const,
  timeline: (id: string) => ["timeline", id] as const,
  ticks: (id: string) => ["ticks", id] as const,
  call: (id: string) => ["call", id] as const,
  person: (username: string) => ["person", username] as const,
  personByPhone: (e164: string) => ["person-by-phone", e164] as const,
  peopleSearch: (query: string) => ["people-search", query] as const,
};
