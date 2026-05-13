import { requireSessionUser } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { listClients } from "@/lib/services/references";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSessionUser();
    const clients = await listClients();
    return successResponse(clients, { meta: { count: clients.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "CLIENT_LIST_FAILED",
      message: "Failed to list clients"
    });
  }
}
