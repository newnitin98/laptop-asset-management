import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById } from "@/lib/services/assets";
import { markAssetLostWorkflow } from "@/lib/workflows/status";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const asset = await getAssetById(context.params.id, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const result = await markAssetLostWorkflow(context.params.id, await request.json(), user.id);
    return successResponse(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "LOST_WORKFLOW_FAILED",
      message: "Failed to mark asset as lost"
    });
  }
}
