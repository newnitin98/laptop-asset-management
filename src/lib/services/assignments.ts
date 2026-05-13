import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { assignmentCreateSchema } from "@/lib/validators/assignment";

export async function listAssignments(scope?: AccessScope) {
  const where =
    scope?.restrictToEmployee && scope.employeeId
      ? {
          employeeId: scope.employeeId,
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

  return db.assetAssignment.findMany({
    where,
    include: {
      asset: true,
      employee: true,
      department: true,
      location: true
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function createAssignment(input: unknown, changedBy?: string | null) {
  const data = assignmentCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const assignment = await tx.assetAssignment.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("ASSIGNMENT", assignment.id, "ASSIGN", {
        changedBy,
        newValue: assignment
      })
    });
    return assignment;
  });
}
