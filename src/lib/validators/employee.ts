import { z } from "zod";

export const employeeCreateSchema = z.object({
  employeeId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  clientId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  email: z.string().email().optional(),
  isActive: z.boolean().optional()
});

export const employeeUpdateSchema = employeeCreateSchema.partial();
