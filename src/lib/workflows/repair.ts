import type { Prisma, RepairStatus } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import { ValidationError } from "@/lib/errors";
import {
  repairUpdateWorkflowSchema,
  repairWorkflowSchema
} from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

export async function sendAssetToRepairWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = repairWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(asset.status, ["ACTIVE", "REPAIR_PENDING", "HOLD"], "REPAIR");

    const activeAssignment = await tx.assetAssignment.findFirst({
      where: {
        assetId,
        isActive: true
      }
    });

    if (activeAssignment) {
      await tx.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          isActive: false,
          returnDate: parseDateInput(data.sentDate),
          returnCondition: "DAMAGED",
          returnNotes: data.notes ?? data.issueDesc
        }
      });

      await tx.returnRecord.upsert({
        where: { assignmentId: activeAssignment.id },
        update: {
          returnDate: parseDateInput(data.sentDate),
          condition: "DAMAGED",
          notes: data.notes ?? data.issueDesc,
          nextStatus: "AT_REPAIR"
        },
        create: {
          assetId,
          assignmentId: activeAssignment.id,
          returnDate: parseDateInput(data.sentDate),
          condition: "DAMAGED",
          notes: data.notes ?? data.issueDesc,
          missingAccessories: [],
          nextStatus: "AT_REPAIR"
        }
      });
    }

    const repairJob = await tx.repairJob.create({
      data: {
        assetId,
        vendorId: data.vendorId,
        locationId: data.locationId,
        issueDesc: data.issueDesc,
        partsUsed: data.partsUsed,
        sentDate: parseDateInput(data.sentDate),
        receivedDate: parseDateInput(data.receivedDate),
        status: data.status ?? "OPEN",
        repairCost: data.repairCost,
        notes: data.notes,
        createdBy: data.createdBy
      }
    });

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "AT_REPAIR",
        statusNote: data.issueDesc
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("REPAIR", repairJob.id, "REPAIR", {
          changedBy,
          newValue: repairJob as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "REPAIR", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      repairJob,
      asset: updatedAsset
    };
  });
}

export async function updateRepairJobWorkflow(repairJobId: string, input: unknown, changedBy?: string | null) {
  const data = repairUpdateWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const repairJob = await tx.repairJob.findUnique({
      where: { id: repairJobId },
      include: { asset: true }
    });

    if (!repairJob) {
      throw new ValidationError("Repair job not found", "REPAIR_JOB_NOT_FOUND");
    }

    const updatedRepairJob = await tx.repairJob.update({
      where: { id: repairJobId },
      data: {
        partsUsed: data.partsUsed,
        receivedDate: parseDateInput(data.receivedDate),
        status: data.status,
        repairCost: data.repairCost,
        notes: data.notes
      }
    });

    let nextAssetStatus = repairJob.asset.status;
    if (data.status === "COMPLETED") {
      nextAssetStatus = "READY_DISPATCH";
    }
    if (data.status === "CANNOT_REPAIR") {
      nextAssetStatus = "DECOMMISSIONED";
    }

    const updatedAsset =
      nextAssetStatus !== repairJob.asset.status
        ? await tx.asset.update({
            where: { id: repairJob.assetId },
            data: {
              status: nextAssetStatus
            }
          })
        : repairJob.asset;

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry(
          "REPAIR",
          updatedRepairJob.id,
          data.status === "COMPLETED" ? "REPAIR_COMPLETE" : "UPDATE",
          {
            changedBy,
            oldValue: repairJob as unknown as Prisma.InputJsonValue,
            newValue: updatedRepairJob as unknown as Prisma.InputJsonValue
          }
        ),
        buildAuditLogEntry("ASSET", updatedAsset.id, "UPDATE", {
          changedBy,
          oldValue: repairJob.asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      repairJob: updatedRepairJob,
      asset: updatedAsset
    };
  });
}
