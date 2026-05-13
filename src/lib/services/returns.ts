import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { returnCreateSchema } from "@/lib/validators/return";

export async function listReturnRecords(scope?: AccessScope) {
  const where =
    scope?.restrictToEmployee && scope.employeeId
      ? {
          assignment: {
            employeeId: scope.employeeId
          },
          isDeleted: false
        }
      : {
          isDeleted: false,
          ...(scope?.clientId
            ? {
                asset: {
                  clientId: scope.clientId,
                  isDeleted: false
                }
              }
            : {})
        };

  return db.returnRecord.findMany({
    where,
    include: {
      asset: true,
      assignment: true
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function createReturnRecord(input: unknown, changedBy?: string | null) {
  const data = returnCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const returnRecord = await tx.returnRecord.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("RETURN_RECORD", returnRecord.id, "RETURN", {
        changedBy,
        newValue: returnRecord
      })
    });
    return returnRecord;
  });
}
