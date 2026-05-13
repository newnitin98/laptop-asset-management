import { requirePermission, requireSessionUser } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createDepartment, listDepartments } from "@/lib/services/references";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSessionUser();
    const departments = await listDepartments();
    return successResponse(departments, { meta: { count: departments.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "DEPARTMENT_LIST_FAILED",
      message: "Failed to list departments"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const body = await request.json();
    const department = await createDepartment(body, user.id);
    return successResponse(department, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "DEPARTMENT_CREATE_FAILED",
      message: "Failed to create department"
    });
  }
}
