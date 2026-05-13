import { z } from "zod";

export const dispositionCreateSchema = z.object({
  assetId: z.string().uuid(),
  vendorId: z.string().uuid().optional(),
  type: z.enum(["SALE", "SCRAP"]),
  effectiveDate: z.string().date().optional(),
  buyerName: z.string().trim().optional(),
  amount: z.number().nonnegative().optional(),
  reason: z.string().trim().optional(),
  notes: z.string().trim().optional()
});
