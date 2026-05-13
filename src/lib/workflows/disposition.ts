import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import { ValidationError } from "@/lib/errors";
import {
  scrapWorkflowSchema,
  sellWorkflowSchema
} from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

export async function sellAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = sellWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(asset.status, ["AT_REPAIR", "READY_DISPATCH", "DECOMMISSIONED", "HOLD"], "SELL");

    const disposition = await tx.dispositionRecord.create({
      data: {
        assetId,
        vendorId: data.vendorId,
        type: "SALE",
        effectiveDate: parseDateInput(data.effectiveDate),
        buyerName: data.buyerName,
        amount: data.amount,
        notes: data.notes
      }
    });

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "SOLD",
        statusNote: data.notes
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("DISPOSITION", disposition.id, "SELL", {
          changedBy,
          newValue: disposition as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "SELL", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      disposition,
      asset: updatedAsset
    };
  });
}

export async function scrapAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = scrapWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    if (asset.status === "ACTIVE" || asset.status === "SOLD") {
      throw new ValidationError("Asset cannot be scrapped in its current status", "INVALID_STATUS_TRANSITION");
    }

    const disposition = await tx.dispositionRecord.create({
      data: {
        assetId,
        vendorId: data.vendorId,
        type: "SCRAP",
        effectiveDate: parseDateInput(data.effectiveDate),
        reason: data.reason,
        notes: data.notes
      }
    });

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "DECOMMISSIONED",
        statusNote: data.reason
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("DISPOSITION", disposition.id, "SCRAP", {
          changedBy,
          newValue: disposition as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "SCRAP", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      disposition,
      asset: updatedAsset
    };
  });
}
