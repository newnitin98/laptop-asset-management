import type { Prisma } from "@prisma/client";

import { buildAuditLogEntry } from "@/lib/audit";
import { db } from "@/lib/db";
import { ValidationError, WorkflowError } from "@/lib/errors";
import { holdWorkflowSchema, lostWorkflowSchema } from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

function buildHoldNote(input: { reason: string; expectedReleaseDate?: string; requestedBy?: string; notes?: string }) {
  return [
    `[HOLD] ${input.reason}`,
    input.expectedReleaseDate ? `Release: ${input.expectedReleaseDate}` : null,
    input.requestedBy ? `Requested by: ${input.requestedBy}` : null,
    input.notes ?? null
  ]
    .filter(Boolean)
    .join(" | ");
}

function buildLostNote(input: { lossDate: string; reportedBy: string; remarks: string; policeReportReference?: string }) {
  return [
    `[LOST] ${input.remarks}`,
    `Loss date: ${input.lossDate}`,
    `Reported by: ${input.reportedBy}`,
    input.policeReportReference ? `Reference: ${input.policeReportReference}` : null
  ]
    .filter(Boolean)
    .join(" | ");
}

export async function holdAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = holdWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(
      asset.status,
      ["READY_DISPATCH", "PENDING_CLEARANCE", "ACTIVE", "CLIENT_ASSIGNED"],
      "HOLD"
    );

    const activeAssignment = await tx.assetAssignment.findFirst({
      where: {
        assetId,
        isActive: true,
        isDeleted: false
      }
    });

    if (activeAssignment) {
      throw new WorkflowError(
        "HOLD_REQUIRES_RETURN",
        "Return asset before placing on hold"
      );
    }

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "HOLD",
        statusNote: buildHoldNote(data)
      }
    });

    await tx.auditLog.create({
      data: buildAuditLogEntry("ASSET", updatedAsset.id, "UPDATE", {
        changedBy,
        oldValue: asset as unknown as Prisma.InputJsonValue,
        newValue: updatedAsset as unknown as Prisma.InputJsonValue,
        notes: updatedAsset.statusNote
      })
    });

    return {
      asset: updatedAsset
    };
  });
}

export async function markAssetLostWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = lostWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    if (asset.status === "SOLD" || asset.status === "DECOMMISSIONED") {
      throw new WorkflowError(
        "INVALID_STATUS_TRANSITION",
        `Cannot mark asset as lost when asset is ${asset.status}`,
        {
          currentStatus: asset.status,
          attemptedAction: "LOST"
        }
      );
    }

    const activeAssignment = await tx.assetAssignment.findFirst({
      where: {
        assetId,
        isActive: true,
        isDeleted: false
      }
    });

    let closedAssignment = null;
    let returnRecord = null;

    if (activeAssignment) {
      closedAssignment = await tx.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          isActive: false,
          returnDate: parseDateInput(data.lossDate),
          returnCondition: "INCOMPLETE",
          returnNotes: buildLostNote(data)
        }
      });

      returnRecord = await tx.returnRecord.upsert({
        where: { assignmentId: activeAssignment.id },
        update: {
          returnDate: parseDateInput(data.lossDate),
          condition: "INCOMPLETE",
          notes: buildLostNote(data),
          nextStatus: "LOST",
          createdBy: changedBy ?? undefined
        },
        create: {
          assetId,
          assignmentId: activeAssignment.id,
          locationId: activeAssignment.locationId ?? undefined,
          returnDate: parseDateInput(data.lossDate),
          condition: "INCOMPLETE",
          notes: buildLostNote(data),
          missingAccessories: [],
          nextStatus: "LOST",
          createdBy: changedBy ?? undefined
        }
      });
    }

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "LOST",
        statusNote: buildLostNote(data)
      }
    });

    await tx.auditLog.createMany({
      data: [
        ...(closedAssignment
          ? [
              buildAuditLogEntry("ASSIGNMENT", closedAssignment.id, "RETURN", {
                changedBy,
                oldValue: activeAssignment as unknown as Prisma.InputJsonValue,
                newValue: closedAssignment as unknown as Prisma.InputJsonValue,
                notes: updatedAsset.statusNote ?? undefined
              })
            ]
          : []),
        ...(returnRecord
          ? [
              buildAuditLogEntry("RETURN_RECORD", returnRecord.id, "RETURN", {
                changedBy,
                newValue: returnRecord as unknown as Prisma.InputJsonValue,
                notes: updatedAsset.statusNote ?? undefined
              })
            ]
          : []),
        buildAuditLogEntry("ASSET", updatedAsset.id, "UPDATE", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue,
          notes: updatedAsset.statusNote ?? undefined
        })
      ]
    });

    return {
      asset: updatedAsset,
      assignment: closedAssignment,
      returnRecord
    };
  });
}
