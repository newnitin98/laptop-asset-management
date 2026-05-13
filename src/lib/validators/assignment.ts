import { z } from "zod";

export const assignmentCreateSchema = z.object({
  assetId: z.string().uuid(),
  employeeId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  issueDate: z.string().date().optional(),
  station: z.string().trim().optional(),
  fromSource: z.string().trim().optional(),
  isActive: z.boolean().optional()
});
