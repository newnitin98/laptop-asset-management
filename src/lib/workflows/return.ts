import type { AssetStatus, Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import { ValidationError } from "@/lib/errors";
import { returnWorkflowSchema } from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

function getNextStatus(condition: "GOOD" | "DAMAGED" | "INCOMPLETE"): AssetStatus {
  if (condition === "DAMAGED") {
    return "REPAIR_PENDING";
  }

  return "READY_DISPATCH";
}

export async function returnAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = returnWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(asset.status, ["ACTIVE", "CLIENT_ASSIGNED"], "RETURN");

    const activeAssignment = await tx.assetAssignment.findFirst({
      where: {
        assetId,
        isActive: true,
        isDeleted: false
      }
    });

    if (!activeAssignment) {
      throw new ValidationError("No active assignment found for asset", "ACTIVE_ASSIGNMENT_NOT_FOUND");
    }

    const nextStatus = getNextStatus(data.condition);

    const updatedAssignment = await tx.assetAssignment.update({
      where: { id: activeAssignment.id },
      data: {
        isActive: false,
        returnDate: parseDateInput(data.returnDate),
        returnCondition: data.condition,
        returnNotes: data.notes
      }
    });

    const returnRecord = await tx.returnRecord.create({
      data: {
        assetId,
        assignmentId: activeAssignment.id,
        returnDate: parseDateInput(data.returnDate),
        condition: data.condition,
        notes: data.notes,
        missingAccessories: data.missingAccessories,
        nextStatus
      }
    });

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: nextStatus,
        statusNote: data.notes
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("ASSIGNMENT", updatedAssignment.id, "RETURN", {
          changedBy,
          oldValue: activeAssignment as unknown as Prisma.InputJsonValue,
          newValue: updatedAssignment as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("RETURN_RECORD", returnRecord.id, "RETURN", {
          changedBy,
          newValue: returnRecord as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "RETURN", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      assignment: updatedAssignment,
      returnRecord,
      asset: updatedAsset
    };
  });
}
