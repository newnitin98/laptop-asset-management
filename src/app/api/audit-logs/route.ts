import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { listAuditLogs } from "@/lib/services/audit-logs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS);
    const { searchParams } = new URL(request.url);
    const logs = await listAuditLogs({
      search: searchParams.get("search"),
      limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined
    }, accessScope);

    return successResponse(logs, {
      meta: {
        count: logs.length
      }
    });
  } catch (error) {
    return handleApiError(error, {
      code: "AUDIT_LOG_LIST_FAILED",
      message: "Failed to list audit logs"
    });
  }
}
