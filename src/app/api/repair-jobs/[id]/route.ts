import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { db } from "@/lib/db";
import { PERMISSIONS } from "@/lib/rbac";
import { updateRepairJobWorkflow } from "@/lib/workflows/repair";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_REPAIRS);
    const repairJob = await db.repairJob.findFirst({
      where: accessScope.restrictToEmployee && accessScope.employeeId
        ? {
            id: context.params.id,
            asset: {
              assignments: {
                some: {
                  employeeId: accessScope.employeeId,
                  isActive: true,
                  isDeleted: false
                }
              }
            }
          }
        : {
            id: context.params.id,
            ...(accessScope.clientId
              ? {
                  asset: {
                    clientId: accessScope.clientId,
                    isDeleted: false
                  }
                }
              : {})
          }
    });

    if (!repairJob) {
      return errorResponse("REPAIR_JOB_NOT_FOUND", "Repair job not found", 404);
    }

    const body = await request.json();
    const result = await updateRepairJobWorkflow(context.params.id, body, user.id);
    return successResponse(result);
  } catch (error) {
    return handleApiError(error, {
      code: "REPAIR_UPDATE_FAILED",
      message: "Failed to update repair job"
    });
  }
}
