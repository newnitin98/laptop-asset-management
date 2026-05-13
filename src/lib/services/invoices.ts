import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { invoiceCreateSchema } from "@/lib/validators/invoice";

export async function listInvoices(search?: string | null, scope?: AccessScope) {
  const where: Prisma.InvoiceWhereInput = {
    isDeleted: false
  };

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

  if (search?.trim()) {
    where.OR = [
      { invoiceRef: { contains: search.trim(), mode: "insensitive" } },
      {
        asset: {
          lapNo: { contains: search.trim(), mode: "insensitive" }
        }
      },
      {
        asset: {
          laptopId: { contains: search.trim(), mode: "insensitive" }
        }
      }
    ];
  }

  return db.invoice.findMany({
    where,
    include: {
      asset: true
    },
    orderBy: { createdAt: "desc" }
  });
}

export async function upsertInvoice(input: unknown, changedBy?: string | null) {
  const data = invoiceCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const current = await tx.invoice.findUnique({
      where: { assetId: data.assetId }
    });

    const invoice = await tx.invoice.upsert({
      where: { assetId: data.assetId },
      update: data,
      create: data
    });

    await tx.auditLog.create({
      data: buildAuditLogEntry("INVOICE", invoice.id, current ? "UPDATE" : "CREATE", {
        changedBy,
        oldValue: current ?? undefined,
        newValue: invoice
      })
    });

    return invoice;
  });
}
