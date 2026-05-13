import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { listEmailLogs } from "@/lib/services/email-logs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS);
    const emailLogs = await listEmailLogs();
    return successResponse(emailLogs, { meta: { count: emailLogs.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "EMAIL_LOG_LIST_FAILED",
      message: "Failed to list email logs"
    });
  }
}
