import { applyClientScopeToPayload, requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createEmployee, listEmployees } from "@/lib/services/employees";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_EMPLOYEES);
    const { searchParams } = new URL(request.url);
    const employees = await listEmployees(searchParams.get("search"), accessScope);
    return successResponse(employees, { meta: { count: employees.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "EMPLOYEE_LIST_FAILED",
      message: "Failed to list employees"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_EMPLOYEES);
    const body = applyClientScopeToPayload(await request.json(), accessScope);
    const employee = await createEmployee(body, user.id);
    return successResponse(employee, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "EMPLOYEE_CREATE_FAILED",
      message: "Failed to create employee"
    });
  }
}
