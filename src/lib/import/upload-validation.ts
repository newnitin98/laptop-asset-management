const MAX_IMPORT_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMPORT_EXTENSIONS = [".xlsx", ".xls"] as const;
const ALLOWED_IMPORT_MIME_TYPES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel"
] as const;

function hasAllowedExtension(filename: string) {
  const normalized = filename.trim().toLowerCase();
  return ALLOWED_IMPORT_EXTENSIONS.some((extension) => normalized.endsWith(extension));
}

function hasAllowedMimeType(mimeType: string) {
  return ALLOWED_IMPORT_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMPORT_MIME_TYPES)[number]);
}

export function validateImportUpload(file: File) {
  if (!hasAllowedExtension(file.name)) {
    return {
      ok: false as const,
      code: "UNSUPPORTED_IMPORT_FILE",
      message: "Unsupported import file. Only .xlsx and .xls workbooks are allowed.",
      status: 400
    };
  }

  if (file.type && !hasAllowedMimeType(file.type)) {
    return {
      ok: false as const,
      code: "UNSUPPORTED_IMPORT_FILE",
      message: "Unsupported import file type. Only Excel workbooks are allowed.",
      status: 400
    };
  }

  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    return {
      ok: false as const,
      code: "IMPORT_FILE_TOO_LARGE",
      message: "Import file is too large. The maximum supported size is 25MB.",
      status: 413
    };
  }

  return {
    ok: true as const
  };
}

export { MAX_IMPORT_FILE_SIZE_BYTES };
