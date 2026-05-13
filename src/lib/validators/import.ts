import { z } from "zod";

export const importRequestSchema = z.object({
  filename: z.string().trim().min(1)
});
