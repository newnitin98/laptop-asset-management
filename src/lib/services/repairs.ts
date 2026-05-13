import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { repairCreateSchema } from "@/lib/validators/repair";

export async function listRepairJobs(status?: string | null, scope?: AccessScope) {
  const where: Prisma.RepairJobWhereInput = {
    isDeleted: false
  };

  if (status) {
    where.status = status as Prisma.EnumRepairStatusFilter["equals"];
  }

  if (scope?.restrictToEmployee && scope.employeeId) {
    where.asset = {
      assignments: {
        some: {
          employeeId: scope.employeeId,
          isActive: true,
          isDeleted: false
        }
      }
    };
  } else if (scope?.clientId) {
    where.asset = {
      clientId: scope.clientId,
      isDeleted: false
    };
  }

  return db.repairJob.findMany({
    where,
    include: {
      asset: true,
      vendor: true,
      location: true
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function createRepairJob(input: unknown, changedBy?: string | null) {
  const data = repairCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const repairJob = await tx.repairJob.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("REPAIR", repairJob.id, "REPAIR", {
        changedBy,
        newValue: repairJob
      })
    });
    return repairJob;
  });
}
