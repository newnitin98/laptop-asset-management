import { z } from "zod";

export const returnCreateSchema = z.object({
  assetId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  returnDate: z.string().date().optional(),
  condition: z.enum(["GOOD", "DAMAGED", "INCOMPLETE"]),
  notes: z.string().trim().optional(),
  missingAccessories: z.array(z.string().trim()).default([]),
  nextStatus: z.enum([
    "ACTIVE",
    "READY_DISPATCH",
    "PENDING_CLEARANCE",
    "IN_TRANSIT",
    "AT_REPAIR",
    "REPAIR_PENDING",
    "HOLD",
    "SOLD",
    "LOST",
    "DECOMMISSIONED",
    "CLIENT_ASSIGNED"
  ]),
  createdBy: z.string().trim().optional()
});
