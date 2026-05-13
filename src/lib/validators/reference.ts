import { z } from "zod";

export const departmentSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional()
});

export const locationSchema = z.object({
  code: z.string().trim().min(1),
  city: z.string().trim().min(1),
  region: z.string().trim().optional(),
  country: z.string().trim().optional(),
  isActive: z.boolean().optional()
});

export const vendorSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  type: z.enum(["REPAIR_PARTNER", "SUPPLIER", "BUYER", "OTHER"]).optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  isActive: z.boolean().optional()
});
