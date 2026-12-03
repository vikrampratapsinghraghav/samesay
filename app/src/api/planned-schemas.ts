/**
 * Shapes of the 🔜 planned endpoints, copied from docs/api/API.md because they aren't in
 * @samesay/contracts yet. When an endpoint ships, its shape moves to contracts: delete it here
 * and import it from there.
 */
import { z } from "zod";

const isoDate = z.iso.datetime({ offset: true });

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

export const voiceResponse = z.object({ voice: voiceSchema });
