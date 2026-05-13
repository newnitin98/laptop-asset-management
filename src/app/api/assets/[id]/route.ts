import { applyClientScopeToPayload, requireAnyPermission, requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById, updateAsset } from "@/lib/services/assets";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope } = await requireAnyPermission([
      PERMISSIONS.VIEW_ASSETS,
      PERMISSIONS.VIEW_OWN_ASSETS
    ]);
    const asset = await getAssetById(context.params.id, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    return successResponse(asset);
  } catch (error) {
    return handleApiError(error, {
      code: "ASSET_FETCH_FAILED",
      message: "Failed to fetch asset"
    });
  }
}

export async function PUT(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const existingAsset = await getAssetById(context.params.id, accessScope);
    if (!existingAsset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const body = applyClientScopeToPayload(await request.json(), accessScope);
    const asset = await updateAsset(context.params.id, body, user.id);
    return successResponse(asset);
  } catch (error) {
    return handleApiError(error, {
      code: "ASSET_UPDATE_FAILED",
      message: "Failed to update asset"
    });
  }
}
