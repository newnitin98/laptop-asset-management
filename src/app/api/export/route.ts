import { NextResponse } from "next/server";

import { ForbiddenError, getAccessScope, requireSessionUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { hasPermission, PERMISSIONS } from "@/lib/rbac";
import { buildExportFile, normalizeExportReport } from "@/lib/services/exports";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireSessionUser();
    const accessScope = getAccessScope(user);
    if (accessScope.restrictToEmployee) {
      throw new ForbiddenError("Employee accounts cannot export global reports", "EXPORT_NOT_ALLOWED");
    }

    const { searchParams } = new URL(request.url);
    const report = normalizeExportReport(searchParams.get("report"));

    const permission =
      report === "assets"
        ? PERMISSIONS.VIEW_ASSETS
        : report === "employees"
          ? PERMISSIONS.VIEW_EMPLOYEES
          : report === "assignments"
            ? PERMISSIONS.VIEW_ASSIGNMENTS
            : report === "repairs"
              ? PERMISSIONS.VIEW_REPAIRS
              : report === "dispositions"
                ? PERMISSIONS.VIEW_DISPOSITIONS
                : report === "invoices"
                  ? PERMISSIONS.VIEW_INVOICES
                  : PERMISSIONS.VIEW_AUDIT_LOGS;

    if (!hasPermission(user.roleCode, permission)) {
      throw new ForbiddenError("You do not have permission to export this dataset", "EXPORT_FORBIDDEN");
    }

    const file = await buildExportFile(report, accessScope);
    return new NextResponse(file.content, {
      status: 200,
      headers: {
        "content-type": file.contentType,
        "content-disposition": `attachment; filename="${file.filename}"`,
        "cache-control": "no-store"
      }
    });
  } catch (error) {
    return handleApiError(error, {
      code: "EXPORT_FAILED",
      message: "Failed to generate export"
    });
  }
}
