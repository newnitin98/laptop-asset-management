import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById } from "@/lib/services/assets";
import { sendAssetToRepairWorkflow } from "@/lib/workflows/repair";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_REPAIRS);
    const asset = await getAssetById(context.params.id, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const body = await request.json();
    const result = await sendAssetToRepairWorkflow(context.params.id, body, user.id);
    return successResponse(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "REPAIR_WORKFLOW_FAILED",
      message: "Failed to send asset to repair"
    });
  }
}
