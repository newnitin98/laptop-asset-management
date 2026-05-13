import { NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth";
import { errorResponse, handleApiError } from "@/lib/api-response";
import { getImportTemplateFilename, readImportTemplateFile } from "@/lib/import/template";
import { PERMISSIONS } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.RUN_IMPORTS);

    try {
      const template = await readImportTemplateFile();

      return new NextResponse(template.buffer, {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${getImportTemplateFilename()}"`,
          "Cache-Control": "no-store"
        }
      });
    } catch {
      return errorResponse(
        "IMPORT_TEMPLATE_MISSING",
        "Import template is not available yet. Run npm run generate:import-template first.",
        404
      );
    }
  } catch (error) {
    return handleApiError(error, {
      code: "IMPORT_TEMPLATE_DOWNLOAD_FAILED",
      message: "Failed to download import template"
    });
  }
}
