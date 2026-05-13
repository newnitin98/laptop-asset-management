import { db } from "@/lib/db";
import { buildAuditLogScopeWhere } from "@/lib/audit-scope";
import { ValidationError } from "@/lib/errors";
import type { AccessScope } from "@/lib/rbac";

export const EXPORT_REPORTS = [
  "assets",
  "employees",
  "assignments",
  "repairs",
  "dispositions",
  "invoices",
  "audit"
] as const;

export type ExportReport = (typeof EXPORT_REPORTS)[number];

export interface ExportFile {
  filename: string;
  content: string;
  contentType: string;
}

function csvEscape(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  const serialized = value instanceof Date ? value.toISOString() : String(value);
  if (serialized.includes(",") || serialized.includes("\"") || serialized.includes("\n")) {
    return `"${serialized.replace(/"/g, "\"\"")}"`;
  }

  return serialized;
}

function buildCsv(headers: string[], rows: Array<Array<unknown>>) {
  return [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n");
}

function getTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function ensureExportReport(value: string | null): ExportReport {
  const report = (value ?? "assets").toLowerCase();

  if (!EXPORT_REPORTS.includes(report as ExportReport)) {
    throw new ValidationError("Unsupported export requested", "UNSUPPORTED_EXPORT");
  }

  return report as ExportReport;
}

function getAssetWhere(scope?: AccessScope) {
  if (scope?.clientId) {
    return {
      clientId: scope.clientId,
      isDeleted: false
    };
  }

  return {
    isDeleted: false
  };
}

async function exportAssets(scope?: AccessScope): Promise<ExportFile> {
  const assets = await db.asset.findMany({
    where: getAssetWhere(scope),
    include: {
      client: true,
      assignments: {
        where: { isActive: true, isDeleted: false },
        take: 1,
        include: {
          employee: true,
          department: true,
          location: true
        }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `assets-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      [
        "lapNo",
        "laptopId",
        "assetCategory",
        "status",
        "brand",
        "model",
        "clientCode",
        "employeeCode",
        "employeeName",
        "departmentCode",
        "locationCode",
        "issueDate",
        "statusNote"
      ],
      assets.map((asset) => {
        const assignment = asset.assignments[0];
        return [
          asset.lapNo,
          asset.laptopId,
          asset.assetCategory,
          asset.status,
          asset.brand,
          asset.model,
          asset.client?.code,
          assignment?.employee?.employeeId,
          assignment?.employee?.name,
          assignment?.department?.code,
          assignment?.location?.code,
          assignment?.issueDate,
          asset.statusNote
        ];
      })
    )
  };
}

async function exportEmployees(scope?: AccessScope): Promise<ExportFile> {
  const employees = await db.employee.findMany({
    where: {
      isDeleted: false,
      ...(scope?.clientId ? { clientId: scope.clientId } : {})
    },
    include: {
      client: true,
      department: true,
      location: true,
      _count: {
        select: {
          assignments: {
            where: {
              isActive: true,
              isDeleted: false
            }
          }
        }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `employees-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["employeeId", "name", "email", "clientCode", "departmentCode", "locationCode", "activeAssignments", "isActive"],
      employees.map((employee) => [
        employee.employeeId,
        employee.name,
        employee.email,
        employee.client?.code,
        employee.department?.code,
        employee.location?.code,
        employee._count.assignments,
        employee.isActive
      ])
    )
  };
}

async function exportAssignments(scope?: AccessScope): Promise<ExportFile> {
  const assignments = await db.assetAssignment.findMany({
    where: {
      isDeleted: false,
      ...(scope?.clientId
        ? {
            asset: {
              clientId: scope.clientId,
              isDeleted: false
            }
          }
        : {})
    },
    include: {
      asset: true,
      employee: true,
      department: true,
      location: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `assignments-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["assetLapNo", "assetLaptopId", "employeeId", "employeeName", "departmentCode", "locationCode", "issueDate", "returnDate", "isActive", "station"],
      assignments.map((assignment) => [
        assignment.asset.lapNo,
        assignment.asset.laptopId,
        assignment.employee?.employeeId,
        assignment.employee?.name,
        assignment.department?.code,
        assignment.location?.code,
        assignment.issueDate,
        assignment.returnDate,
        assignment.isActive,
        assignment.station
      ])
    )
  };
}

async function exportRepairs(scope?: AccessScope): Promise<ExportFile> {
  const repairs = await db.repairJob.findMany({
    where: {
      isDeleted: false,
      ...(scope?.clientId
        ? {
            asset: {
              clientId: scope.clientId,
              isDeleted: false
            }
          }
        : {})
    },
    include: {
      asset: true,
      vendor: true,
      location: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `repairs-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["assetLapNo", "status", "vendorCode", "locationCode", "issueDesc", "sentDate", "receivedDate", "repairCost", "notes"],
      repairs.map((repair) => [
        repair.asset.lapNo,
        repair.status,
        repair.vendor?.code,
        repair.location?.code,
        repair.issueDesc,
        repair.sentDate,
        repair.receivedDate,
        repair.repairCost,
        repair.notes
      ])
    )
  };
}

async function exportDispositions(scope?: AccessScope): Promise<ExportFile> {
  const dispositions = await db.dispositionRecord.findMany({
    where: {
      isDeleted: false,
      ...(scope?.clientId
        ? {
            asset: {
              clientId: scope.clientId,
              isDeleted: false
            }
          }
        : {})
    },
    include: {
      asset: true,
      vendor: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `dispositions-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["assetLapNo", "type", "effectiveDate", "buyerName", "vendorCode", "amount", "reason", "notes"],
      dispositions.map((record) => [
        record.asset.lapNo,
        record.type,
        record.effectiveDate,
        record.buyerName,
        record.vendor?.code,
        record.amount,
        record.reason,
        record.notes
      ])
    )
  };
}

async function exportInvoices(scope?: AccessScope): Promise<ExportFile> {
  const invoices = await db.invoice.findMany({
    where: {
      isDeleted: false,
      ...(scope?.clientId
        ? {
            asset: {
              clientId: scope.clientId,
              isDeleted: false
            }
          }
        : {})
    },
    include: {
      asset: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    filename: `invoices-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["assetLapNo", "invoiceRef", "basicAmount", "otherAmount", "gstAmount", "totalAmount", "billAmount", "paidAmount", "paymentDate"],
      invoices.map((invoice) => [
        invoice.asset.lapNo,
        invoice.invoiceRef,
        invoice.basicAmount,
        invoice.otherAmount,
        invoice.gstAmount,
        invoice.totalAmount,
        invoice.billAmount,
        invoice.paidAmount,
        invoice.paymentDate
      ])
    )
  };
}

async function exportAuditLogs(scope?: AccessScope): Promise<ExportFile> {
  const where = await buildAuditLogScopeWhere(scope);
  const auditLogs = await db.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 1000
  });

  return {
    filename: `audit-${getTimestamp()}.csv`,
    contentType: "text/csv; charset=utf-8",
    content: buildCsv(
      ["createdAt", "entityType", "entityId", "action", "changedBy", "notes"],
      auditLogs.map((entry) => [
        entry.createdAt,
        entry.entityType,
        entry.entityId,
        entry.action,
        entry.changedBy,
        entry.notes
      ])
    )
  };
}

export function normalizeExportReport(report: string | null) {
  return ensureExportReport(report);
}

export async function buildExportFile(report: string | null, scope?: AccessScope): Promise<ExportFile> {
  const normalizedReport = ensureExportReport(report);

  switch (normalizedReport) {
    case "assets":
      return exportAssets(scope);
    case "employees":
      return exportEmployees(scope);
    case "assignments":
      return exportAssignments(scope);
    case "repairs":
      return exportRepairs(scope);
    case "dispositions":
      return exportDispositions(scope);
    case "invoices":
      return exportInvoices(scope);
    case "audit":
      return exportAuditLogs(scope);
  }
}
