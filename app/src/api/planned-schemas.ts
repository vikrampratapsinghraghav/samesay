/**
 * Shapes of the 🔜 planned endpoints, copied from docs/api/API.md because they aren't in
 * @samesay/contracts yet. When an endpoint ships, its shape moves to contracts: delete it here
 * and import it from there.
 */
import { publicPersonSchema } from "@samesay/contracts";
import { z } from "zod";

const isoDate = z.iso.datetime({ offset: true });

export const languageSchema = z.enum(["en", "uz", "ru"]);
export type Language = z.infer<typeof languageSchema>;

export const meSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  username: z.string(),
  lang: z.string(),
  isGuest: z.boolean(),
  hasVoice: z.boolean(),
  /** E.164; null for guests. */
  phone: z.string().nullable(),
  usernameChangeableAt: isoDate.nullable(),
  translation: z.object({
    callSecondsLeft: z.number().int().nonnegative(),
    chatCharactersLeft: z.number().int().nonnegative(),
  }),
});
export type Me = z.infer<typeof meSchema>;

export const voiceSchema = z
  .object({ status: z.enum(["processing", "ready", "failed"]), createdAt: isoDate })
  .nullable();
export type Voice = z.infer<typeof voiceSchema>;

export const featuresSchema = z.object({
  calls: z.boolean(),
  translation: z.boolean(),
  voiceCloning: z.boolean(),
});
export type Features = z.infer<typeof featuresSchema>;

export const reportReasonSchema = z.enum(["spam", "abuse", "impersonation", "other"]);
export type ReportReason = z.infer<typeof reportReasonSchema>;

export const meResponse = z.object({ me: meSchema });
export const voiceResponse = z.object({ voice: voiceSchema });
export const availabilityResponse = z.object({ available: z.boolean() });
export const blocksResponse = z.object({ people: z.array(publicPersonSchema) });
export const reportResponse = z.object({ reportId: z.uuid() });
