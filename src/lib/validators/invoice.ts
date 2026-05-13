import { z } from "zod";

export const invoiceCreateSchema = z.object({
  assetId: z.string().uuid(),
  invoiceRef: z.string().trim().optional(),
  basicAmount: z.number().nonnegative().optional(),
  otherAmount: z.number().nonnegative().optional(),
  totalAmount: z.number().nonnegative().optional(),
  gstAmount: z.number().nonnegative().optional(),
  billAmount: z.number().nonnegative().optional(),
  paidAmount: z.number().nonnegative().optional(),
  paymentDate: z.string().date().optional()
});
