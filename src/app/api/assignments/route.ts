import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createAssignment, listAssignments } from "@/lib/services/assignments";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_ASSIGNMENTS);
    const assignments = await listAssignments(accessScope);
    return successResponse(assignments, { meta: { count: assignments.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "ASSIGNMENT_LIST_FAILED",
      message: "Failed to list assignments"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS);
    const body = await request.json();
    const assignment = await createAssignment(body, user.id);
    return successResponse(assignment, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "ASSIGNMENT_CREATE_FAILED",
      message: "Failed to create assignment"
    });
  }
}
