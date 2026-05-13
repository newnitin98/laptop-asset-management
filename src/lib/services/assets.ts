import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import type { AccessScope } from "@/lib/rbac";
import { assetCreateSchema, assetUpdateSchema } from "@/lib/validators/asset";

export interface AssetListFilters {
  search?: string | null;
  status?: string | null;
  assignableOnly?: boolean;
  activeOnly?: boolean;
}

export async function listAssets(filters: AssetListFilters = {}, scope?: AccessScope) {
  const where: Prisma.AssetWhereInput = {
    isDeleted: false
  };

  if (scope?.restrictToEmployee && scope.employeeId) {
    where.assignments = {
      some: {
        employeeId: scope.employeeId,
        isActive: true,
        isDeleted: false
      }
    };
  } else if (scope?.clientId) {
    where.clientId = scope.clientId;
  }

  if (filters.status) {
    where.status = filters.status as never;
  }

  if (filters.assignableOnly) {
    where.status = {
      in: ["READY_DISPATCH", "PENDING_CLEARANCE"]
    };
  }

  if (filters.activeOnly) {
    where.status = {
      in: ["ACTIVE", "CLIENT_ASSIGNED"]
    };
  }

  if (filters.search?.trim()) {
    const query = filters.search.trim();
    where.OR = [
      { lapNo: { contains: query, mode: "insensitive" } },
      { laptopId: { contains: query, mode: "insensitive" } },
      { brand: { contains: query, mode: "insensitive" } },
      { model: { contains: query, mode: "insensitive" } },
      {
        assignments: {
          some: {
            isActive: true,
            employee: {
              name: { contains: query, mode: "insensitive" }
            }
          }
        }
      }
    ];
  }

  return db.asset.findMany({
    where,
    include: {
      client: true,
      invoice: true,
      assignments: {
        where: { isActive: true },
        take: 1,
        include: {
          employee: true,
          department: true,
          location: true
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getAssetById(id: string, scope?: AccessScope) {
  const where: Prisma.AssetWhereInput = {
    id,
    isDeleted: false
  };

  if (scope?.restrictToEmployee && scope.employeeId) {
    where.assignments = {
      some: {
        employeeId: scope.employeeId,
        isActive: true,
        isDeleted: false
      }
    };
  } else if (scope?.clientId) {
    where.clientId = scope.clientId;
  }

  return db.asset.findFirst({
    where,
    include: {
      client: true,
      assignments: {
        include: {
          employee: true,
          department: true,
          location: true
        },
        orderBy: { createdAt: "desc" }
      },
      repairs: true,
      returns: true,
      dispositions: true,
      invoice: true,
      documents: true
    }
  });
}

export async function createAsset(input: unknown, changedBy?: string | null) {
  const data = assetCreateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const asset = await tx.asset.create({ data });
    await tx.auditLog.create({
      data: buildAuditLogEntry("ASSET", asset.id, "CREATE", {
        changedBy,
        newValue: data
      })
    });
    return asset;
  });
}

export async function updateAsset(id: string, input: unknown, changedBy?: string | null) {
  const data = assetUpdateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const currentAsset = await tx.asset.findUniqueOrThrow({ where: { id } });
    const asset = await tx.asset.update({
      where: { id },
      data
    });
    await tx.auditLog.create({
      data: buildAuditLogEntry("ASSET", asset.id, "UPDATE", {
        changedBy,
        oldValue: currentAsset,
        newValue: asset
      })
    });
    return asset;
  });
}
