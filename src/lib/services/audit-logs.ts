import { Prisma } from "@prisma/client";

import { buildAuditLogScopeWhere } from "@/lib/audit-scope";
import { db } from "@/lib/db";
import type { AccessScope } from "@/lib/rbac";

export interface AuditLogFilters {
  limit?: number;
  search?: string | null;
}

export async function listAuditLogs(filters: AuditLogFilters = {}, scope?: AccessScope) {
  const whereClauses: Prisma.AuditLogWhereInput[] = [];
  const scopedWhere = await buildAuditLogScopeWhere(scope);
  if (scopedWhere) {
    whereClauses.push(scopedWhere);
  }

  if (filters.search?.trim()) {
    const query = filters.search.trim();
    whereClauses.push({
      OR: [
        { action: { equals: query as never } },
        { entityType: { equals: query as never } },
        { changedBy: { contains: query, mode: "insensitive" } },
        { notes: { contains: query, mode: "insensitive" } }
      ]
    });
  }

  const where =
    whereClauses.length === 0
      ? {}
      : whereClauses.length === 1
        ? whereClauses[0]
        : { AND: whereClauses };

  return db.auditLog.findMany({
    where,
    orderBy: {
      createdAt: "desc"
    },
    take: filters.limit ?? 50
  });
}
