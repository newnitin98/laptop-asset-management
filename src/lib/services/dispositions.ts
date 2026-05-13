import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { dispositionCreateSchema } from "@/lib/validators/disposition";

export async function listDispositionRecords(type?: string | null, scope?: AccessScope) {
  const where: Prisma.DispositionRecordWhereInput = {
    isDeleted: false
  };

  if (type) {
    where.type = type as Prisma.EnumDispositionTypeFilter["equals"];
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

  return db.dispositionRecord.findMany({
    where,
    include: {
      asset: true,
      vendor: true
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function createDispositionRecord(input: unknown, changedBy?: string | null) {
  const data = dispositionCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const record = await tx.dispositionRecord.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry(
        "DISPOSITION",
        record.id,
        data.type === "SALE" ? "SELL" : "SCRAP",
        { changedBy, newValue: record }
      )
    });
    return record;
  });
}
