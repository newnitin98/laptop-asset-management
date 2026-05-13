import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { getAssetById } from "@/lib/services/assets";
import { listInvoices, upsertInvoice } from "@/lib/services/invoices";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { accessScope } = await requirePermission(PERMISSIONS.VIEW_INVOICES);
    const { searchParams } = new URL(request.url);
    const invoices = await listInvoices(searchParams.get("search"), accessScope);
    return successResponse(invoices, { meta: { count: invoices.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "INVOICE_LIST_FAILED",
      message: "Failed to list invoices"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { accessScope, user } = await requirePermission(PERMISSIONS.MANAGE_INVOICES);
    const body = await request.json();
    if (typeof body.assetId !== "string") {
      return errorResponse("INVALID_REQUEST", "Asset ID is required", 400);
    }

    const asset = await getAssetById(body.assetId, accessScope);
    if (!asset) {
      return errorResponse("ASSET_NOT_FOUND", "Asset not found", 404);
    }

    const invoice = await upsertInvoice(body, user.id);
    return successResponse(invoice, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "INVOICE_UPSERT_FAILED",
      message: "Failed to upsert invoice"
    });
  }
}
