import { z } from "zod";

/** Who is making a request, once their credentials were verified. */
export const principalSchema = z.strictObject({
  userId: z.string().min(1),
  kind: z.enum(["user", "guest"]),
});

export type Principal = z.infer<typeof principalSchema>;
