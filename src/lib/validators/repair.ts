import { z } from "zod";

export const repairCreateSchema = z.object({
  assetId: z.string().uuid(),
  vendorId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  issueDesc: z.string().trim().min(1),
  partsUsed: z.string().trim().optional(),
  sentDate: z.string().date().optional(),
  receivedDate: z.string().date().optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANNOT_REPAIR"]).optional(),
  repairCost: z.number().nonnegative().optional(),
  notes: z.string().trim().optional(),
  createdBy: z.string().trim().optional()
});
