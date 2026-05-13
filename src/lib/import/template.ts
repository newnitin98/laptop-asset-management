import { access, readFile } from "node:fs/promises";
import path from "node:path";

const IMPORT_TEMPLATE_FILENAME = "ITAM_Import_Template.xlsx";

export function getImportTemplatePath() {
  return path.join(process.cwd(), "templates", IMPORT_TEMPLATE_FILENAME);
}

export function getImportTemplateFilename() {
  return IMPORT_TEMPLATE_FILENAME;
}

export async function readImportTemplateFile() {
  const templatePath = getImportTemplatePath();
  await access(templatePath);

  return {
    filename: IMPORT_TEMPLATE_FILENAME,
    path: templatePath,
    buffer: await readFile(templatePath)
  };
}
