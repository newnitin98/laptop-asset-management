import { requirePermission } from "@/lib/auth";
import { handleApiError, successResponse } from "@/lib/api-response";
import { PERMISSIONS } from "@/lib/rbac";
import { createDocument, listDocuments } from "@/lib/services/documents";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.VIEW_AUDIT_LOGS);
    const documents = await listDocuments();
    return successResponse(documents, { meta: { count: documents.length } });
  } catch (error) {
    return handleApiError(error, {
      code: "DOCUMENT_LIST_FAILED",
      message: "Failed to list documents"
    });
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.MANAGE_ASSETS);
    const body = await request.json();
    const document = await createDocument(body, user.id);
    return successResponse(document, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      code: "DOCUMENT_CREATE_FAILED",
      message: "Failed to create document"
    });
  }
}
