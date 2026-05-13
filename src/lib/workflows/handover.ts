import type { Prisma } from "@prisma/client";

import { buildAuditLogEntry } from "@/lib/audit";
import { db } from "@/lib/db";
import { ValidationError, WorkflowError } from "@/lib/errors";
import { handoverWorkflowSchema } from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

function toSourceChain(sourceChain: Prisma.JsonValue | null, employeeName: string, issueDate: string) {
  const entries = Array.isArray(sourceChain)
    ? sourceChain.filter((value): value is string => typeof value === "string")
    : [];

  return [...entries, `HANDOVER:${employeeName}:${issueDate}`];
}

export async function handoverAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = handoverWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      include: {
        assignments: {
          where: {
            isActive: true,
            isDeleted: false
          },
          include: {
            employee: true
          },
          take: 1
        }
      }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(asset.status, ["ACTIVE", "CLIENT_ASSIGNED"], "HANDOVER");

    if (data.condition === "DAMAGED") {
      throw new WorkflowError(
        "HANDOVER_REQUIRES_REPAIR",
        "Damaged assets cannot be handed over directly. Return the asset and send it to repair first."
      );
    }

    const activeAssignment = asset.assignments[0];
    if (!activeAssignment) {
      throw new ValidationError("No active assignment found for asset", "ACTIVE_ASSIGNMENT_NOT_FOUND");
    }

    let employee = data.employeeId
      ? await tx.employee.findUnique({ where: { id: data.employeeId } })
      : null;

    if (!employee && data.employeeCode) {
      employee = await tx.employee.upsert({
        where: { employeeId: data.employeeCode },
        update: {
          name: data.employeeName ?? data.employeeCode,
          clientId: data.clientId ?? asset.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        },
        create: {
          employeeId: data.employeeCode,
          name: data.employeeName ?? data.employeeCode,
          clientId: data.clientId ?? asset.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        }
      });
    }

    if (!employee && data.employeeName) {
      employee = await tx.employee.create({
        data: {
          name: data.employeeName,
          clientId: data.clientId ?? asset.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        }
      });
    }

    if (!employee) {
      throw new ValidationError("Employee not found", "EMPLOYEE_NOT_FOUND");
    }

    if (activeAssignment.employeeId && activeAssignment.employeeId === employee.id) {
      throw new WorkflowError(
        "HANDOVER_TARGET_MATCHES_CURRENT_ASSIGNEE",
        "Asset is already assigned to the selected employee."
      );
    }

    const closedAssignment = await tx.assetAssignment.update({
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
        nextStatus: "READY_DISPATCH",
        createdBy: changedBy ?? undefined
      }
    });

    const nextAccessories = data.accessories.length > 0 ? data.accessories : asset.accessories ?? [];

    const newAssignment = await tx.assetAssignment.create({
      data: {
        assetId,
        employeeId: employee.id,
        departmentId: data.departmentId ?? employee.departmentId ?? undefined,
        locationId: data.locationId ?? employee.locationId ?? undefined,
        issueDate: parseDateInput(data.issueDate),
        station: data.station,
        fromSource: data.fromSource,
        accessoriesSnapshot: nextAccessories as Prisma.InputJsonValue,
        isActive: true
      }
    });

    const employeeLabel = employee.name || employee.employeeId || employee.id;
    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "ACTIVE",
        statusNote: data.notes ?? `Handed over to ${employeeLabel}`,
        sourceChain: toSourceChain(asset.sourceChain, employeeLabel, data.issueDate) as Prisma.InputJsonValue
      }
    });

    const previousHolder =
      activeAssignment.employee?.name ??
      activeAssignment.employee?.employeeId ??
      activeAssignment.employeeId ??
      "UNASSIGNED";
    const handoverDocument = await tx.document.create({
      data: {
        assetId,
        assignmentId: newAssignment.id,
        employeeId: employee.id,
        returnRecordId: returnRecord.id,
        entityType: "ASSIGNMENT",
        title: `Handover ${asset.lapNo}`,
        fileName: `handover-${asset.lapNo}-${newAssignment.id}.json`,
        mimeType: "application/json",
        storagePath: `virtual://handover/${assetId}/${newAssignment.id}`,
        metadata: {
          workflow: "HANDOVER",
          previousAssignmentId: activeAssignment.id,
          newAssignmentId: newAssignment.id,
          previousHolder,
          nextHolder: employeeLabel,
          returnDate: data.returnDate,
          issueDate: data.issueDate,
          condition: data.condition,
          missingAccessories: data.missingAccessories,
          accessories: nextAccessories
        }
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("ASSIGNMENT", closedAssignment.id, "RETURN", {
          changedBy,
          oldValue: activeAssignment as unknown as Prisma.InputJsonValue,
          newValue: closedAssignment as unknown as Prisma.InputJsonValue,
          notes: `[HANDOVER] ${previousHolder} -> ${employeeLabel}`
        }),
        buildAuditLogEntry("RETURN_RECORD", returnRecord.id, "RETURN", {
          changedBy,
          newValue: returnRecord as unknown as Prisma.InputJsonValue,
          notes: `[HANDOVER] ${previousHolder} -> ${employeeLabel}`
        }),
        buildAuditLogEntry("ASSIGNMENT", newAssignment.id, "ASSIGN", {
          changedBy,
          newValue: newAssignment as unknown as Prisma.InputJsonValue,
          notes: `[HANDOVER] ${previousHolder} -> ${employeeLabel}`
        }),
        buildAuditLogEntry("DOCUMENT", handoverDocument.id, "CREATE", {
          changedBy,
          newValue: handoverDocument as unknown as Prisma.InputJsonValue,
          notes: `[HANDOVER] ${asset.lapNo}`
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "UPDATE", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue,
          notes: `[HANDOVER] ${previousHolder} -> ${employeeLabel}`
        })
      ]
    });

    return {
      previousAssignment: closedAssignment,
      returnRecord,
      assignment: newAssignment,
      asset: updatedAsset,
      document: handoverDocument,
      employee
    };
  });
}
