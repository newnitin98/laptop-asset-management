import { z } from "zod";

import { ASSET_CATEGORIES, ASSET_STATUSES } from "@/types";

export const assetStatusSchema = z.enum(ASSET_STATUSES);
export const assetCategorySchema = z.enum(ASSET_CATEGORIES);

export const assetCreateSchema = z.object({
  lapNo: z.string().trim().min(1),
  assetCategory: assetCategorySchema,
  laptopId: z.string().trim().min(1).optional(),
  clientId: z.string().uuid().optional(),
  brand: z.string().trim().optional(),
  model: z.string().trim().optional(),
  cpu: z.string().trim().optional(),
  ram: z.string().trim().optional(),
  hdd: z.string().trim().optional(),
  purchaseYear: z.string().trim().optional(),
  warranty: z.string().trim().optional(),
  status: assetStatusSchema.default("READY_DISPATCH"),
  statusNote: z.string().trim().optional(),
  fromSource: z.string().trim().optional(),
  sourceChain: z.array(z.string().trim()).default([]),
  accessories: z.array(z.string().trim()).default([]),
  monitorScreen: z.string().trim().optional(),
  monitorNo: z.string().trim().optional()
});

export const assetUpdateSchema = assetCreateSchema.partial();
