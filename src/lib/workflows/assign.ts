import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import { ValidationError, WorkflowError } from "@/lib/errors";
import { assignWorkflowSchema } from "@/lib/validators/workflow";
import { ensureAllowedStatus, parseDateInput } from "@/lib/workflows/shared";

export async function assignAssetWorkflow(assetId: string, input: unknown, changedBy?: string | null) {
  const data = assignWorkflowSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      include: {
        assignments: {
          where: { isActive: true },
          include: { employee: true }
        }
      }
    });

    if (!asset) {
      throw new ValidationError("Asset not found", "ASSET_NOT_FOUND");
    }

    ensureAllowedStatus(asset.status, ["READY_DISPATCH", "PENDING_CLEARANCE"], "ASSIGN");

    if (asset.assignments.length > 0) {
      throw new WorkflowError(
        "ACTIVE_ASSIGNMENT_EXISTS",
        "Asset already has an active assignment"
      );
    }

    let employee = data.employeeId
      ? await tx.employee.findUnique({ where: { id: data.employeeId } })
      : null;

    if (!employee && data.employeeCode) {
      employee = await tx.employee.upsert({
        where: { employeeId: data.employeeCode },
        update: {
          name: data.employeeName ?? data.employeeCode,
          clientId: data.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        },
        create: {
          employeeId: data.employeeCode,
          name: data.employeeName ?? data.employeeCode,
          clientId: data.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        }
      });
    }

    if (!employee && data.employeeName) {
      employee = await tx.employee.create({
        data: {
          name: data.employeeName,
          clientId: data.clientId,
          departmentId: data.departmentId,
          locationId: data.locationId
        }
      });
    }

    if (!employee) {
      throw new ValidationError("Employee not found", "EMPLOYEE_NOT_FOUND");
    }

    const assignment = await tx.assetAssignment.create({
      data: {
        assetId,
        employeeId: employee.id,
        departmentId: data.departmentId ?? employee.departmentId ?? undefined,
        locationId: data.locationId ?? employee.locationId ?? undefined,
        issueDate: parseDateInput(data.issueDate),
        station: data.station,
        fromSource: data.fromSource,
        isActive: true
      }
    });

    const updatedAsset = await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "ACTIVE"
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("ASSIGNMENT", assignment.id, "ASSIGN", {
          changedBy,
          newValue: assignment as unknown as Prisma.InputJsonValue
        }),
        buildAuditLogEntry("ASSET", updatedAsset.id, "ASSIGN", {
          changedBy,
          oldValue: asset as unknown as Prisma.InputJsonValue,
          newValue: updatedAsset as unknown as Prisma.InputJsonValue
        })
      ]
    });

    return {
      assignment,
      asset: updatedAsset,
      employee
    };
  });
}
