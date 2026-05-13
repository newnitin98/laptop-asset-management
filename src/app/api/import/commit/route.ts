import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError, successResponse } from "@/lib/api-response";
import { validateImportUpload } from "@/lib/import/upload-validation";
import { PERMISSIONS } from "@/lib/rbac";
import { commitImportFile } from "@/lib/workflows/import";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await requirePermission(PERMISSIONS.RUN_IMPORTS);
    const formData = await request.formData();
    const file = formData.get("file");
    const forceValue = formData.get("force");
    const force =
      typeof forceValue === "string" &&
      ["1", "true", "yes", "on"].includes(forceValue.trim().toLowerCase());

    if (!(file instanceof File)) {
      return errorResponse("INVALID_IMPORT_FILE", "Expected a file field named 'file'", 400);
    }

    const validation = validateImportUpload(file);
    if (!validation.ok) {
      return errorResponse(validation.code, validation.message, validation.status);
    }

    const summary = await commitImportFile(file, user.id, { force });
    return successResponse(summary, {
      status: 201,
      meta: {
        count: summary.rowsParsed,
        inserted: summary.rowsInserted,
        updated: summary.rowsUpdated
      }
    });
  } catch (error) {
    return handleApiError(error, {
      code: "IMPORT_COMMIT_FAILED",
      message: "Failed to commit import file"
    });
  }
}
