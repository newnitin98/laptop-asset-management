import { requirePermission, requireSessionUser } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createLocation, listLocations } from "@/lib/services/references";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSessionUser();
    const locations = await listLocations();
    return successResponse(locations, { meta: { count: locations.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "LOCATION_LIST_FAILED",
      message: "Failed to list locations"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const body = await request.json();
    const location = await createLocation(body, user.id);
    return successResponse(location, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "LOCATION_CREATE_FAILED",
      message: "Failed to create location"
    });
  }
}
