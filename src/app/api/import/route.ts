import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { listImportRuns } from "@/lib/services/import";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.VIEW_IMPORT_HISTORY);
    const runs = await listImportRuns();
    return successResponse(runs, {
      meta: {
        count: runs.length
      }
    });
  } catch (error) {
    return handleApiError(error, {
      code: "IMPORT_RUNS_FETCH_FAILED",
      message: "Failed to fetch import history"
    });
  }
}
