import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createReturnRecord, listReturnRecords } from "@/lib/services/returns";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_ASSIGNMENTS);
    const returns = await listReturnRecords(accessScope);
    return successResponse(returns, { meta: { count: returns.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "RETURN_LIST_FAILED",
      message: "Failed to list returns"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS);
    const body = await request.json();
    const returnRecord = await createReturnRecord(body, user.id);
    return successResponse(returnRecord, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "RETURN_CREATE_FAILED",
      message: "Failed to create return record"
    });
  }
}
