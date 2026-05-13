import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import {
  createDispositionRecord,
  listDispositionRecords
} from "@/lib/services/dispositions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_DISPOSITIONS);
    const dispositions = await listDispositionRecords(undefined, accessScope);
    return successResponse(dispositions, { meta: { count: dispositions.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "DISPOSITION_LIST_FAILED",
      message: "Failed to list dispositions"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_DISPOSITIONS);
    const body = await request.json();
    const disposition = await createDispositionRecord(body, user.id);
    return successResponse(disposition, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "DISPOSITION_CREATE_FAILED",
      message: "Failed to create disposition"
    });
  }
}
