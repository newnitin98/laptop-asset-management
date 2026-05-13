import type { AuditEntityType, Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import type { AccessScope } from "@/lib/rbac";

const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";

type ScopedAuditEntityIds = Partial<Record<
  | "ASSET"
  | "ASSET_ACCESSORY"
  | "ASSET_SPECIFICATION"
  | "ASSIGNMENT"
  | "CLIENT"
  | "DISPOSITION"
  | "DOCUMENT"
  | "EMPLOYEE"
  | "INVOICE"
  | "REPAIR"
  | "RETURN_RECORD",
  string[]
>>;

function buildInFilter(ids: string[]) {
  return ids.length > 0 ? ids : [EMPTY_UUID];
}

export async function getScopedAuditEntityIds(scope?: AccessScope): Promise<ScopedAuditEntityIds | null> {
  if (!scope?.clientId || scope.isSuperAdmin) {
    return null;
  }

  const assets = await db.asset.findMany({
    where: {
      clientId: scope.clientId,
      isDeleted: false
    },
    select: { id: true }
  });
  const assetIds = assets.map((item) => item.id);

  const [employees, assignments, repairs, returns, dispositions, invoices, documents, accessories, specifications] =
    await Promise.all([
      db.employee.findMany({
        where: { clientId: scope.clientId, isDeleted: false },
        select: { id: true }
      }),
      db.assetAssignment.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.repairJob.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.returnRecord.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.dispositionRecord.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.invoice.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.document.findMany({
        where: {
          isDeleted: false,
          OR: [
            { assetId: { in: buildInFilter(assetIds) } },
            { employee: { clientId: scope.clientId, isDeleted: false } }
          ]
        },
        select: { id: true }
      }),
      db.assetAccessory.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      }),
      db.assetSpecification.findMany({
        where: {
          assetId: { in: buildInFilter(assetIds) },
          isDeleted: false
        },
        select: { id: true }
      })
    ]);

  return {
    ASSET: assetIds,
    ASSET_ACCESSORY: accessories.map((item) => item.id),
    ASSET_SPECIFICATION: specifications.map((item) => item.id),
    ASSIGNMENT: assignments.map((item) => item.id),
    CLIENT: [scope.clientId],
    DISPOSITION: dispositions.map((item) => item.id),
    DOCUMENT: documents.map((item) => item.id),
    EMPLOYEE: employees.map((item) => item.id),
    INVOICE: invoices.map((item) => item.id),
    REPAIR: repairs.map((item) => item.id),
    RETURN_RECORD: returns.map((item) => item.id)
  };
}

export async function buildAuditLogScopeWhere(scope?: AccessScope): Promise<Prisma.AuditLogWhereInput | undefined> {
  const scopedEntityIds = await getScopedAuditEntityIds(scope);
  if (!scopedEntityIds) {
    return undefined;
  }

  return {
    OR: Object.entries(scopedEntityIds).map(([entityType, ids]) => ({
      entityType: entityType as AuditEntityType,
      entityId: {
        in: buildInFilter(ids ?? [])
      }
    }))
  };
}
