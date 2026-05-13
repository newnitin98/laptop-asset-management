import { z } from "zod";

export const documentCreateSchema = z.object({
  assetId: z.string().uuid().optional(),
  employeeId: z.string().uuid().optional(),
  repairId: z.string().uuid().optional(),
  returnRecordId: z.string().uuid().optional(),
  dispositionId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  entityType: z.enum([
    "ASSET",
    "ASSIGNMENT",
    "REPAIR",
    "RETURN_RECORD",
    "DISPOSITION",
    "INVOICE",
    "IMPORT_RUN",
    "EMPLOYEE",
    "VENDOR"
  ]),
  title: z.string().trim().min(1),
  fileName: z.string().trim().min(1),
  mimeType: z.string().trim().optional(),
  storagePath: z.string().trim().min(1),
  metadata: z.record(z.unknown()).optional()
});
