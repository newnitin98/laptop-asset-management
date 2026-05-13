import type { AssetCategory, ParsedImportRow } from "@/types";

export function getCellValue(row: unknown[], index: number) {
  return row[index] ?? null;
}

export function asTrimmedString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  const stringValue = String(value).trim();
  return stringValue.length > 0 ? stringValue : null;
}

export function parseExcelDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number") {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const date = new Date(excelEpoch.getTime() + value * 24 * 60 * 60 * 1000);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function parseNumeric(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const normalized = String(value).replace(/,/g, "").trim();
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseAssetCategory(lapNo: string | null): AssetCategory | null {
  if (!lapNo) {
    return null;
  }

  if (lapNo.startsWith("L/")) return "STANDARD";
  if (lapNo.startsWith("O/")) return "OLD";
  if (lapNo.startsWith("I/")) return "INVENTORY";
  if (lapNo.startsWith("AD/")) return "ALTER_DOMAS";
  if (lapNo.startsWith("R/")) return "REFURB";

  return null;
}

export function buildDuplicateKey(row: Pick<ParsedImportRow, "laptopId" | "lapNo">) {
  if (row.laptopId) {
    return `laptop_id:${row.laptopId.toUpperCase()}`;
  }

  if (row.lapNo) {
    return `lap_no:${row.lapNo.toUpperCase()}`;
  }

  return null;
}

export function findMissingRequiredFields(row: Pick<ParsedImportRow, "lapNo" | "laptopId">) {
  const missing: string[] = [];

  if (!row.lapNo && !row.laptopId) {
    missing.push("lap_no_or_laptop_id");
  }

  return missing;
}
