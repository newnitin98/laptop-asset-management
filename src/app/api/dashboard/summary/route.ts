import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getDashboardSummary } from "@/lib/services/dashboard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_DASHBOARD);
    const summary = await getDashboardSummary(accessScope);
    return successResponse(summary);
  } catch (error) {
    return handleApiError(error, {
      code: "DASHBOARD_SUMMARY_FAILED",
      message: "Failed to load dashboard summary"
    });
  }
}
