import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { employeeCreateSchema, employeeUpdateSchema } from "@/lib/validators/employee";

export async function listEmployees(search?: string | null, scope?: AccessScope) {
  const where: Prisma.EmployeeWhereInput = {
    isDeleted: false
  };

  if (scope?.restrictToEmployee && scope.employeeId) {
    where.id = scope.employeeId;
  } else if (scope?.clientId) {
    where.clientId = scope.clientId;
  }

  if (search?.trim()) {
    where.OR = [
      { name: { contains: search.trim(), mode: "insensitive" } },
      { employeeId: { contains: search.trim(), mode: "insensitive" } },
      { department: { code: { contains: search.trim(), mode: "insensitive" } } }
    ];
  }

  return db.employee.findMany({
    where,
    include: {
      client: true,
      department: true,
      location: true,
      _count: {
        select: {
          assignments: {
            where: {
              isActive: true
            }
          }
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function createEmployee(input: unknown, changedBy?: string | null) {
  const data = employeeCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const employee = await tx.employee.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("EMPLOYEE", employee.id, "CREATE", {
        changedBy,
        newValue: employee
      })
    });
    return employee;
  });
}

export async function updateEmployee(id: string, input: unknown, changedBy?: string | null) {
  const data = employeeUpdateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const currentEmployee = await tx.employee.findUniqueOrThrow({ where: { id } });
    const employee = await tx.employee.update({
      where: { id },
      data
    });
    await tx.auditLog.create({
      data: buildAuditLogEntry("EMPLOYEE", employee.id, "UPDATE", {
        changedBy,
        oldValue: currentEmployee,
        newValue: employee
      })
    });
    return employee;
  });
}
