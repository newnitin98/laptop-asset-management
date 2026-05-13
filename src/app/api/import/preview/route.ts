import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { validateImportUpload } from "@/lib/import/upload-validation";
import { PERMISSIONS } from "@/lib/rbac";
import { previewImportFile } from "@/lib/workflows/import";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requirePermission(PERMISSIONS.RUN_IMPORTS);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return errorResponse("INVALID_IMPORT_FILE", "Expected a file field named 'file'", 400);
    }

    const validation = validateImportUpload(file);
    if (!validation.ok) {
      return errorResponse(validation.code, validation.message, validation.status);
    }

    const summary = await previewImportFile(file);
    return successResponse(summary, {
      status: 200,
      meta: {
        count: summary.rowsParsed,
        warnings: summary.warnings.length,
        errors: summary.errors.length
      }
    });
  } catch (error) {
    return handleApiError(error, {
      code: "IMPORT_PREVIEW_FAILED",
      message: "Failed to preview import file"
    });
  }
}
