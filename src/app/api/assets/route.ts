import { applyClientScopeToPayload, requireAnyPermission, requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createAsset, listAssets } from "@/lib/services/assets";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { accessScope } = await requireAnyPermission([
      PERMISSIONS.VIEW_ASSETS,
      PERMISSIONS.VIEW_OWN_ASSETS
    ]);
    const { searchParams } = new URL(request.url);
    const assets = await listAssets({
      search: searchParams.get("search"),
      status: searchParams.get("status"),
      assignableOnly: searchParams.get("assignableOnly") === "true",
      activeOnly: searchParams.get("activeOnly") === "true"
    }, accessScope);
    return successResponse(assets, { meta: { count: assets.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "ASSET_LIST_FAILED",
      message: "Failed to list assets"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const body = applyClientScopeToPayload(await request.json(), accessScope);
    const asset = await createAsset(body, user.id);
    return successResponse(asset, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "ASSET_CREATE_FAILED",
      message: "Failed to create asset"
    });
  }
}
