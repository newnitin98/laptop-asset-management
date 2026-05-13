import { requirePermission, requireSessionUser } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createVendor, listVendors } from "@/lib/services/references";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSessionUser();
    const vendors = await listVendors();
    return successResponse(vendors, { meta: { count: vendors.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "VENDOR_LIST_FAILED",
      message: "Failed to list vendors"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const body = await request.json();
    const vendor = await createVendor(body, user.id);
    return successResponse(vendor, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "VENDOR_CREATE_FAILED",
      message: "Failed to create vendor"
    });
  }
}
