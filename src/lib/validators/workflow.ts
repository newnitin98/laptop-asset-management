import { z } from "zod";

export const assignWorkflowSchema = z
  .object({
    employeeId: z.string().uuid().optional(),
    employeeCode: z.string().trim().min(1).optional(),
    employeeName: z.string().trim().min(1).optional(),
    clientId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    locationId: z.string().uuid().optional(),
    issueDate: z.string().date(),
    station: z.string().trim().min(1),
    fromSource: z.string().trim().min(1)
  })
  .refine((value) => Boolean(value.employeeId || value.employeeCode || value.employeeName), {
    message: "Employee selection is required",
    path: ["employeeId"]
  });

export const returnWorkflowSchema = z.object({
  returnDate: z.string().date(),
  condition: z.enum(["GOOD", "DAMAGED", "INCOMPLETE"]),
  notes: z.string().trim().optional(),
  missingAccessories: z.array(z.string().trim()).default([])
});

export const repairWorkflowSchema = z.object({
  vendorId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  issueDesc: z.string().trim().min(1),
  partsUsed: z.string().trim().optional(),
  sentDate: z.string().date(),
  receivedDate: z.string().date().optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANNOT_REPAIR"]).optional(),
  repairCost: z.coerce.number().nonnegative().optional(),
  notes: z.string().trim().optional(),
  createdBy: z.string().trim().optional()
});

export const repairUpdateWorkflowSchema = z.object({
  partsUsed: z.string().trim().optional(),
  receivedDate: z.string().date().optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANNOT_REPAIR"]),
  repairCost: z.coerce.number().nonnegative().optional(),
  notes: z.string().trim().optional()
});

export const sellWorkflowSchema = z.object({
  vendorId: z.string().uuid().optional(),
  buyerName: z.string().trim().min(1),
  effectiveDate: z.string().date(),
  amount: z.coerce.number().nonnegative().optional(),
  notes: z.string().trim().optional()
});

export const scrapWorkflowSchema = z.object({
  vendorId: z.string().uuid().optional(),
  effectiveDate: z.string().date(),
  reason: z.string().trim().min(1),
  notes: z.string().trim().optional()
});

export const handoverWorkflowSchema = z
  .object({
    returnDate: z.string().date(),
    condition: z.enum(["GOOD", "DAMAGED", "INCOMPLETE"]),
    notes: z.string().trim().optional(),
    missingAccessories: z.array(z.string().trim()).default([]),
    employeeId: z.string().uuid().optional(),
    employeeCode: z.string().trim().min(1).optional(),
    employeeName: z.string().trim().min(1).optional(),
    clientId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    locationId: z.string().uuid().optional(),
    issueDate: z.string().date(),
    station: z.string().trim().min(1),
    fromSource: z.string().trim().min(1),
    accessories: z.array(z.string().trim()).default([])
  })
  .refine((value) => Boolean(value.employeeId || value.employeeCode || value.employeeName), {
    message: "Employee selection is required",
    path: ["employeeId"]
  });

export const holdWorkflowSchema = z.object({
  reason: z.string().trim().min(1),
  expectedReleaseDate: z.string().date().optional(),
  requestedBy: z.string().trim().min(1).optional(),
  notes: z.string().trim().optional()
});

export const lostWorkflowSchema = z.object({
  lossDate: z.string().date(),
  reportedBy: z.string().trim().min(1),
  remarks: z.string().trim().min(1),
  policeReportReference: z.string().trim().optional()
});
