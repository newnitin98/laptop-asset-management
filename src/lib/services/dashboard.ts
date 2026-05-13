import { db } from "@/lib/db";
import type { AccessScope } from "@/lib/rbac";

export async function getDashboardSummary(scope?: AccessScope) {
  const assetWhere =
    scope?.restrictToEmployee && scope.employeeId
      ? {
          isDeleted: false,
          assignments: {
            some: {
              employeeId: scope.employeeId,
              isActive: true,
              isDeleted: false
            }
          }
        }
      : {
          isDeleted: false,
          ...(scope?.clientId ? { clientId: scope.clientId } : {})
        };

  const assignmentWhere =
    scope?.restrictToEmployee && scope.employeeId
      ? {
          isDeleted: false,
          isActive: true,
          employeeId: scope.employeeId
        }
      : {
          isDeleted: false,
          isActive: true,
          ...(scope?.clientId
            ? {
                asset: {
                  clientId: scope.clientId,
                  isDeleted: false
                }
              }
            : {})
        };

  const [totalAssets, activeAssignments, readyDispatch, atRepair, clientCounts, clients] =
    await Promise.all([
      db.asset.count({
        where: assetWhere
      }),
      db.assetAssignment.count({
        where: assignmentWhere
      }),
      db.asset.count({
        where: {
          ...assetWhere,
          status: "READY_DISPATCH"
        }
      }),
      db.asset.count({
        where: {
          ...assetWhere,
          status: "AT_REPAIR"
        }
      }),
      db.asset.groupBy({
        by: ["clientId"],
        where: assetWhere,
        _count: {
          _all: true
        }
      }),
      db.client.findMany({
        where: {
          isDeleted: false,
          ...(scope?.clientId ? { id: scope.clientId } : {})
        }
      })
    ]);

  const clientMap = new Map(clients.map((client) => [client.id, client.name]));
  const fleetByClient = clientCounts
    .map((entry) => ({
      name: entry.clientId ? clientMap.get(entry.clientId) ?? "Unknown" : "Unassigned",
      count: entry._count._all
    }))
    .sort((left, right) => right.count - left.count);

  return {
    totalAssets,
    activeAssignments,
    readyDispatch,
    atRepair,
    fleetByClient
  };
}
