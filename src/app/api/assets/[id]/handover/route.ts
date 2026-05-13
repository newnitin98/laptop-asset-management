import { ForbiddenError, applyClientScopeToPayload, requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { db } from "@/lib/db";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById } from "@/lib/services/assets";
import { handoverAssetWorkflow } from "@/lib/workflows/handover";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS);
    const asset = await getAssetById(context.params.id, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const body = applyClientScopeToPayload(await request.json(), accessScope) as Record<string, unknown>;
    if (!accessScope.isSuperAdmin && typeof body.employeeId === "string") {
      const employee = await db.employee.findFirst({
        where: {
          id: body.employeeId,
          clientId: accessScope.clientId,
          isDeleted: false
        }
      });

      if (!employee) {
        throw new ForbiddenError(
          "You can only hand over assets to employees in your own client",
          "CLIENT_SCOPE_MISMATCH"
        );
      }
    }

    const result = await handoverAssetWorkflow(context.params.id, body, user.id);
    return successResponse(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "HANDOVER_WORKFLOW_FAILED",
      message: "Failed to hand over asset"
    });
  }
}
