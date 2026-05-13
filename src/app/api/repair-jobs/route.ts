import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById } from "@/lib/services/assets";
import { createRepairJob, listRepairJobs } from "@/lib/services/repairs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_REPAIRS);
    const { searchParams } = new URL(request.url);
    const repairJobs = await listRepairJobs(searchParams.get("status"), accessScope);
    return successResponse(repairJobs, { meta: { count: repairJobs.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "REPAIR_LIST_FAILED",
      message: "Failed to list repair jobs"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_REPAIRS);
    const body = await request.json();
    if (typeof body.assetId !== "string") {
      return errorResponse("INVALID_REQUEST", "Asset ID is required", 400);
    }

    const asset = await getAssetById(body.assetId, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const repairJob = await createRepairJob(body, user.id);
    return successResponse(repairJob, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "REPAIR_CREATE_FAILED",
      message: "Failed to create repair job"
    });
  }
}
