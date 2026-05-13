import * as XLSX from "xlsx";

import { parseAccessories } from "@/lib/import/accessories-parser";
import { parseFromSource } from "@/lib/import/from-field-parser";
import { normalizeStatus } from "@/lib/import/status-map";
import {
  asTrimmedString,
  buildDuplicateKey,
  findMissingRequiredFields,
  getCellValue,
  parseAssetCategory,
  parseExcelDate,
  parseNumeric
} from "@/lib/import/utils";
import type {
  ImportErrorDetail,
  ImportParseSummary,
  ImportSheetKind,
  ImportSheetSummary,
  ImportWarning,
  ParsedImportRow
} from "@/types";

type ParsedSheetKind = Exclude<ImportSheetKind, "SUMMARY" | "UNKNOWN">;
type SheetLayout =
  | "MASTER_LIKE"
  | "ALTER_DOMAS"
  | "SALE"
  | "OLD_LAPTOP"
  | "TEMPLATE_ASSETS"
  | "TEMPLATE_INVOICES"
  | "TEMPLATE_REPAIRS"
  | "TEMPLATE_DISPOSITIONS";

interface ParsedSheet {
  rows: ParsedImportRow[];
  warnings: ImportWarning[];
  errors: ImportErrorDetail[];
  rowsDetected: number;
  skippedRows: number;
  unmappedColumns: string[];
}

const MASTER_LIKE_SHEETS = new Set<ParsedSheetKind>([
  "MASTER",
  "ACTION",
  "MAC",
  "AMD_OFFICE",
  "ZEN",
  "TESSELL",
  "JUPITOR",
  "KINECTIVE",
  "OS",
  "TEMPLATE_ASSETS"
]);

const REFERENCE_SHEETS = new Set<ImportSheetKind>([
  "ACTION",
  "MAC",
  "AMD_OFFICE",
  "OS",
  "TESSELL",
  "JUPITOR",
  "KINECTIVE"
]);

const CLIENT_CODE_BY_SHEET: Record<ParsedSheetKind, string | null> = {
  MASTER: "AMD_OFFICE",
  ACTION: "AMD_OFFICE",
  MAC: "AMD_OFFICE",
  AMD_OFFICE: "AMD_OFFICE",
  ZEN: "ZEN",
  ALTER_DOMAS: "ALTER_DOMAS",
  TESSELL: "TESSELL",
  JUPITOR: "JUPITOR",
  KINECTIVE: "KINECTIVE",
  SALE: "AMD_OFFICE",
  OLD_LAPTOP: "AMD_OFFICE",
  OS: "OS_TEAM",
  TEMPLATE_ASSETS: null,
  TEMPLATE_INVOICES: null,
  TEMPLATE_REPAIRS: null,
  TEMPLATE_DISPOSITIONS: null,
  README: null,
  DROPDOWN_VALUES: null
};

const DATA_PRIORITY: Record<ParsedSheetKind, number> = {
  MASTER: 1,
  OS: 2,
  ACTION: 3,
  AMD_OFFICE: 4,
  MAC: 5,
  TESSELL: 6,
  JUPITOR: 7,
  KINECTIVE: 8,
  OLD_LAPTOP: 9,
  SALE: 10,
  ZEN: 11,
  ALTER_DOMAS: 12,
  TEMPLATE_INVOICES: 13,
  TEMPLATE_REPAIRS: 14,
  TEMPLATE_DISPOSITIONS: 15,
  TEMPLATE_ASSETS: 16,
  README: 99,
  DROPDOWN_VALUES: 99
};

const STATUS_PRIORITY: Record<ParsedSheetKind, number> = {
  MASTER: 1,
  ACTION: 1,
  MAC: 1,
  AMD_OFFICE: 1,
  TESSELL: 1,
  JUPITOR: 1,
  KINECTIVE: 1,
  OS: 2,
  ALTER_DOMAS: 2,
  OLD_LAPTOP: 3,
  ZEN: 4,
  SALE: 5,
  TEMPLATE_INVOICES: 0,
  TEMPLATE_REPAIRS: 0,
  TEMPLATE_DISPOSITIONS: 0,
  TEMPLATE_ASSETS: 6,
  README: 0,
  DROPDOWN_VALUES: 0
};

const CLIENT_PRIORITY: Record<string, number> = {
  AMD_OFFICE: 1,
  OS_TEAM: 2,
  ZEN: 2,
  ALTER_DOMAS: 3,
  TESSELL: 4,
  JUPITOR: 4,
  KINECTIVE: 4
};

const HEADER_ALIASES = {
  clientCode: ["CLIENT"],
  fromSource: ["FROM", "SOURCE / FROM"],
  lapNo: ["LAP NO.", "LAPTOP NO", "LAPTOP NO.", "LAPTOP NO"],
  employeeId: ["ID", "EMPLOYEE ID"],
  departmentCode: ["DEPT", "DEPARTMENT"],
  employeeName: ["EMPLOYEE NAME", "ASSIGNED TO EMPLOYEE", "EMPLOYEE NAME / BUYER"],
  status: ["STATUS", "ASSET STATUS"],
  issueDate: ["ISSUE DATE", "ISSUE DATE ", "INVOICE DATE"],
  station: ["STATION", "STATION / LOCATION"],
  ram: ["RAM"],
  hdd: ["HDD", "STORAGE"],
  cpu: ["CONFIGRATION", "PROCESSOR"],
  laptopId: ["LAPTOP ID.", "LAPTOP ID", "SERIAL NO", "SERIAL NO.", "SERIAL NUMBER"],
  brand: ["LAPTOP BRAND", "LAPTOP MODEL", "BRAND"],
  model: ["MODEL"],
  purchaseYear: ["YEAR", "PURCHASE YEAR"],
  warranty: ["WARRANTY", "WARRANTY END DATE"],
  accessories: ["OTHER", "ACCESSORIES"],
  monitorScreen: ["SCREEN"],
  monitorNo: ["NO"],
  invoiceRef: ["INVOICE", "INVOICE ", "INVOICE NUMBER"],
  invoiceBasic: ["BASIC", "BASIC AMOUNT"],
  invoiceOther: ["OTHER.1", "OTHER CHARGES"],
  invoiceTotal: ["TOTAL", "TOTAL BILL AMOUNT"],
  invoiceGst: ["GST", "GST AMOUNT"],
  billAmount: ["BILL AMT", "TOTAL BILL AMOUNT"],
  paidAmount: ["PAID AMT", "PAID AMOUNT"],
  paymentDate: ["PAYMENT DATE"],
  employeeEmail: ["EMPLOYEE EMAIL"],
  employeePhone: ["EMPLOYEE PHONE"],
  assetTag: ["ASSET TAG"],
  warrantyStart: ["WARRANTY START DATE"],
  vendorName: ["VENDOR NAME", "BUYER / SCRAP VENDOR"],
  remarks: ["REMARKS"],
  repairIssueDescription: ["ISSUE DESCRIPTION"],
  repairStatus: ["REPAIR STATUS"],
  repairDispatchDate: ["DISPATCH DATE"],
  repairExpectedReturnDate: ["EXPECTED RETURN DATE"],
  repairActualReturnDate: ["ACTUAL RETURN DATE"],
  repairCost: ["REPAIR COST"],
  partsReplaced: ["PARTS REPLACED"],
  dispositionType: ["DISPOSITION TYPE"],
  dispositionDate: ["DISPOSITION DATE"],
  saleAmount: ["SALE AMOUNT"],
  approvalReference: ["APPROVAL REFERENCE"],
  monitorDetails: ["MONITOR DETAILS"]
} satisfies Record<string, string[]>;

function detectSheetKind(sheetName: string): ImportSheetKind {
  const normalized = sheetName.trim().toUpperCase();

  if (normalized === "README") return "README";
  if (normalized === "DROPDOWN_VALUES") return "DROPDOWN_VALUES";
  if (normalized === "LAPTOP_ASSETS") return "TEMPLATE_ASSETS";
  if (normalized === "INVOICES") return "TEMPLATE_INVOICES";
  if (normalized === "REPAIRS") return "TEMPLATE_REPAIRS";
  if (normalized === "DISPOSITIONS") return "TEMPLATE_DISPOSITIONS";

  if (normalized.startsWith("MASTER")) return "MASTER";
  if (normalized.startsWith("ACTION")) return "ACTION";
  if (normalized.startsWith("MAC")) return "MAC";
  if (normalized.startsWith("AMD OFFICE")) return "AMD_OFFICE";
  if (normalized.startsWith("ZEN")) return "ZEN";
  if (normalized.startsWith("ALTER DOMAS")) return "ALTER_DOMAS";
  if (normalized.startsWith("TESSELL")) return "TESSELL";
  if (normalized.startsWith("JUPITOR")) return "JUPITOR";
  if (normalized.startsWith("KINECTIVE")) return "KINECTIVE";
  if (normalized.startsWith("SALE")) return "SALE";
  if (normalized.startsWith("OLD LAPTOP")) return "OLD_LAPTOP";
  if (normalized.startsWith("OS-8+4=12")) return "OS";
  if (normalized.startsWith("SUMMARY")) return "SUMMARY";

  return "UNKNOWN";
}

function getSheetLayout(sheetKind: ParsedSheetKind): SheetLayout {
  if (sheetKind === "TEMPLATE_ASSETS") {
    return "TEMPLATE_ASSETS";
  }

  if (sheetKind === "TEMPLATE_INVOICES") {
    return "TEMPLATE_INVOICES";
  }

  if (sheetKind === "TEMPLATE_REPAIRS") {
    return "TEMPLATE_REPAIRS";
  }

  if (sheetKind === "TEMPLATE_DISPOSITIONS") {
    return "TEMPLATE_DISPOSITIONS";
  }

  if (MASTER_LIKE_SHEETS.has(sheetKind)) {
    return "MASTER_LIKE";
  }

  if (sheetKind === "ALTER_DOMAS") {
    return "ALTER_DOMAS";
  }

  if (sheetKind === "SALE") {
    return "SALE";
  }

  return "OLD_LAPTOP";
}

function normalizeHeaderValue(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[.:]/g, "")
    .trim()
    .toUpperCase();
}

function detectHeaderRowIndex(rows: unknown[][], sheetKind: ParsedSheetKind) {
  const expectedHeaders =
    sheetKind === "ALTER_DOMAS"
      ? ["LAPTOP NO", "SERIAL NO", "STATUS"]
      : ["LAP NO.", "STATUS"];

  for (let index = 0; index < rows.length; index += 1) {
    const normalizedRow = (rows[index] ?? []).map(normalizeHeaderValue);
    const matches = expectedHeaders.every((header) =>
      normalizedRow.includes(normalizeHeaderValue(header))
    );
    if (matches) {
      return index;
    }
  }

  return sheetKind === "ALTER_DOMAS" ? 0 : 2;
}

function buildHeaderIndex(headers: unknown[]) {
  const headerIndex = new Map<string, number[]>();

  headers.forEach((header, index) => {
    const normalized = normalizeHeaderValue(header);
    if (normalized) {
      const matches = headerIndex.get(normalized) ?? [];
      matches.push(index);
      headerIndex.set(normalized, matches);
    }
  });

  return headerIndex;
}

function getHeaderValue(
  row: unknown[],
  headerIndex: Map<string, number[]>,
  aliases: string[],
  occurrence = 0
) {
  for (const alias of aliases) {
    const matches = headerIndex.get(normalizeHeaderValue(alias));
    const match = matches?.[occurrence];
    if (match !== undefined) {
      return getCellValue(row, match);
    }
  }

  return null;
}

function getRecognizedHeaders(sheetKind: ParsedSheetKind) {
  if (
    sheetKind === "TEMPLATE_INVOICES" ||
    sheetKind === "TEMPLATE_REPAIRS" ||
    sheetKind === "TEMPLATE_DISPOSITIONS" ||
    sheetKind === "TEMPLATE_ASSETS"
  ) {
    const values = new Set<string>();
    for (const aliases of Object.values(HEADER_ALIASES)) {
      aliases.forEach((alias) => values.add(normalizeHeaderValue(alias)));
    }

    return values;
  }

  if (sheetKind === "ALTER_DOMAS") {
    return new Set([
      "SR NO",
      "LAPTOP NO",
      "ASSIGNED TO EMPLOYEE",
      "LAPTOP MODEL",
      "SERIAL NO",
      "STATUS",
      "ISSUE DATE"
    ]);
  }

  const values = new Set<string>();
  for (const aliases of Object.values(HEADER_ALIASES)) {
    aliases.forEach((alias) => values.add(normalizeHeaderValue(alias)));
  }

  return values;
}

function getUnmappedColumns(headers: unknown[], sheetKind: ParsedSheetKind) {
  const recognizedHeaders = getRecognizedHeaders(sheetKind);

  return headers
    .map((header) => asTrimmedString(header))
    .filter((header): header is string => Boolean(header))
    .filter((header) => !recognizedHeaders.has(normalizeHeaderValue(header)));
}

function firstNonEmptyString(...values: unknown[]) {
  for (const value of values) {
    const normalized = asTrimmedString(value);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function buildWarrantyValue(endDate: unknown, startDate: unknown) {
  const endValue = parseExcelDate(endDate);
  if (endValue) {
    return endValue;
  }

  const startValue = parseExcelDate(startDate);
  return startValue ?? asTrimmedString(endDate) ?? asTrimmedString(startDate);
}

function parseRepairStatusValue(value: unknown) {
  const normalized = normalizeHeaderValue(value);

  switch (normalized) {
    case "OPEN":
      return "OPEN" as const;
    case "IN_PROGRESS":
    case "IN PROGRESS":
      return "IN_PROGRESS" as const;
    case "COMPLETED":
      return "COMPLETED" as const;
    case "CANNOT_REPAIR":
    case "CANNOT REPAIR":
      return "CANNOT_REPAIR" as const;
    default:
      return null;
  }
}

function parseDispositionTypeValue(value: unknown) {
  const normalized = normalizeHeaderValue(value);

  switch (normalized) {
    case "SALE":
      return "SALE" as const;
    case "SCRAP":
      return "SCRAP" as const;
    default:
      return null;
  }
}

function parseCommonRow(
  sourceSheet: string,
  sheetKind: ParsedSheetKind,
  rowNumber: number,
  values: {
    clientCode?: string | null;
    lapNo?: unknown;
    employeeId?: unknown;
    departmentCode?: unknown;
    employeeName?: unknown;
    status?: unknown;
    issueDate?: unknown;
    station?: unknown;
    ram?: unknown;
    hdd?: unknown;
    cpu?: unknown;
    laptopId?: unknown;
    brand?: unknown;
    model?: unknown;
    purchaseYear?: unknown;
    warranty?: unknown;
    accessories?: unknown;
    monitorScreen?: unknown;
    monitorNo?: unknown;
    invoiceRef?: unknown;
    invoiceBasic?: unknown;
    invoiceOther?: unknown;
    invoiceTotal?: unknown;
    invoiceGst?: unknown;
    billAmount?: unknown;
    paidAmount?: unknown;
    paymentDate?: unknown;
    fromSource?: unknown;
    employeeEmail?: unknown;
    vendorName?: unknown;
    remarks?: unknown;
    repairStatus?: unknown;
    repairIssueDescription?: unknown;
    repairExpectedReturnDate?: unknown;
    repairActualReturnDate?: unknown;
    repairCost?: unknown;
    partsReplaced?: unknown;
    dispositionType?: unknown;
    dispositionDate?: unknown;
    dispositionBuyerName?: unknown;
    dispositionAmount?: unknown;
    dispositionApprovalReference?: unknown;
  }
): ParsedImportRow {
  const lapNo = asTrimmedString(values.lapNo);
  const employeeId = asTrimmedString(values.employeeId);
  const employeeName = asTrimmedString(values.employeeName);
  const originalStatus = asTrimmedString(values.status);
  const normalizedStatus = normalizeStatus({
    rawStatus: originalStatus,
    employeeId,
    employeeName,
    sheetKind
  });

  const manualReviewReasons = [...normalizedStatus.reviewReasons];
  let requiresManualReview = normalizedStatus.requiresManualReview;

  if (!employeeId && employeeName) {
    manualReviewReasons.push("Missing employee ID");
    requiresManualReview = true;
  }

  if (!asTrimmedString(values.laptopId) && lapNo) {
    manualReviewReasons.push("Missing serial number; lap no will be used for dedup");
  }

  return {
    rowNumber,
    sourceSheet,
    sheetKind,
    clientCode: values.clientCode ?? null,
    lapNo,
    assetCategory: parseAssetCategory(lapNo),
    laptopId: asTrimmedString(values.laptopId),
    employeeId,
    employeeName,
    departmentCode: asTrimmedString(values.departmentCode),
    station: asTrimmedString(values.station),
    originalStatus,
    status: normalizedStatus.status,
    statusNote: normalizedStatus.statusNote,
    statusMapped: normalizedStatus.isMapped,
    issueDate: parseExcelDate(values.issueDate),
    brand: asTrimmedString(values.brand),
    model: asTrimmedString(values.model),
    cpu: asTrimmedString(values.cpu),
    ram: asTrimmedString(values.ram),
    hdd: asTrimmedString(values.hdd),
    purchaseYear: asTrimmedString(values.purchaseYear),
    warranty: asTrimmedString(values.warranty),
    fromSource: asTrimmedString(values.fromSource),
    sourceChain: parseFromSource(asTrimmedString(values.fromSource)),
    accessories: parseAccessories(asTrimmedString(values.accessories)),
    monitorScreen: asTrimmedString(values.monitorScreen),
    monitorNo: asTrimmedString(values.monitorNo),
    invoiceRef: asTrimmedString(values.invoiceRef),
    invoiceBasic: parseNumeric(values.invoiceBasic),
    invoiceOther: parseNumeric(values.invoiceOther),
    invoiceTotal: parseNumeric(values.invoiceTotal),
    invoiceGst: parseNumeric(values.invoiceGst),
    billAmount: parseNumeric(values.billAmount),
    paidAmount: parseNumeric(values.paidAmount),
    paymentDate: parseExcelDate(values.paymentDate),
    employeeEmail: asTrimmedString(values.employeeEmail),
    vendorName: asTrimmedString(values.vendorName),
    remarks: asTrimmedString(values.remarks),
    repairStatus: parseRepairStatusValue(values.repairStatus),
    repairIssueDescription: asTrimmedString(values.repairIssueDescription),
    repairExpectedReturnDate: parseExcelDate(values.repairExpectedReturnDate),
    repairActualReturnDate: parseExcelDate(values.repairActualReturnDate),
    repairCost: parseNumeric(values.repairCost),
    partsReplaced: asTrimmedString(values.partsReplaced),
    dispositionType: parseDispositionTypeValue(values.dispositionType),
    dispositionDate: parseExcelDate(values.dispositionDate),
    dispositionBuyerName: asTrimmedString(values.dispositionBuyerName),
    dispositionAmount: parseNumeric(values.dispositionAmount),
    dispositionApprovalReference: asTrimmedString(values.dispositionApprovalReference),
    sourceReferences: [`${sourceSheet}#${rowNumber}`],
    requiresManualReview,
    manualReviewReasons: [...new Set(manualReviewReasons)]
  };
}

function parseHeaderSheetRows(
  sheetName: string,
  rows: unknown[][],
  sheetKind: ParsedSheetKind
): ParsedSheet {
  const warnings: ImportWarning[] = [];
  const errors: ImportErrorDetail[] = [];
  const parsedRows: ParsedImportRow[] = [];
  let skippedRows = 0;

  const headerRowIndex = detectHeaderRowIndex(rows, sheetKind);
  const headerRow = rows[headerRowIndex] ?? [];
  const headerIndex = buildHeaderIndex(headerRow);
  const unmappedColumns = getUnmappedColumns(headerRow, sheetKind);
  let rowsDetected = 0;

  for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    if (!Array.isArray(row) || row.every((cell) => asTrimmedString(cell) === null)) {
      continue;
    }

    rowsDetected += 1;

    const parsedRow = parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
      clientCode: CLIENT_CODE_BY_SHEET[sheetKind],
      fromSource: getHeaderValue(row, headerIndex, HEADER_ALIASES.fromSource),
      lapNo: getHeaderValue(row, headerIndex, HEADER_ALIASES.lapNo),
      employeeId: getHeaderValue(row, headerIndex, HEADER_ALIASES.employeeId),
      departmentCode: getHeaderValue(row, headerIndex, HEADER_ALIASES.departmentCode),
      employeeName: getHeaderValue(row, headerIndex, HEADER_ALIASES.employeeName),
      status: getHeaderValue(row, headerIndex, HEADER_ALIASES.status),
      issueDate: getHeaderValue(row, headerIndex, HEADER_ALIASES.issueDate),
      station: getHeaderValue(row, headerIndex, HEADER_ALIASES.station),
      ram: getHeaderValue(row, headerIndex, HEADER_ALIASES.ram),
      hdd: getHeaderValue(row, headerIndex, HEADER_ALIASES.hdd),
      cpu: getHeaderValue(row, headerIndex, HEADER_ALIASES.cpu),
      laptopId: getHeaderValue(row, headerIndex, HEADER_ALIASES.laptopId),
      brand: getHeaderValue(row, headerIndex, HEADER_ALIASES.brand),
      model: getHeaderValue(row, headerIndex, HEADER_ALIASES.model),
      purchaseYear: getHeaderValue(row, headerIndex, HEADER_ALIASES.purchaseYear),
      warranty: getHeaderValue(row, headerIndex, HEADER_ALIASES.warranty),
      accessories: getHeaderValue(row, headerIndex, HEADER_ALIASES.accessories),
      monitorScreen: getHeaderValue(row, headerIndex, HEADER_ALIASES.monitorScreen),
      monitorNo: getHeaderValue(row, headerIndex, HEADER_ALIASES.monitorNo),
      invoiceRef: getHeaderValue(row, headerIndex, HEADER_ALIASES.invoiceRef),
      invoiceBasic: getHeaderValue(row, headerIndex, HEADER_ALIASES.invoiceBasic),
      invoiceOther: getHeaderValue(row, headerIndex, HEADER_ALIASES.invoiceOther),
      invoiceTotal: getHeaderValue(row, headerIndex, HEADER_ALIASES.invoiceTotal),
      invoiceGst: getHeaderValue(row, headerIndex, HEADER_ALIASES.invoiceGst),
      billAmount: getHeaderValue(row, headerIndex, HEADER_ALIASES.billAmount),
      paidAmount: getHeaderValue(row, headerIndex, HEADER_ALIASES.paidAmount),
      paymentDate: getHeaderValue(row, headerIndex, HEADER_ALIASES.paymentDate)
    });

    const missingFields = findMissingRequiredFields(parsedRow);
    if (missingFields.length > 0) {
      errors.push({
        rowNumber: parsedRow.rowNumber,
        field: missingFields.join(","),
        message: "Missing both laptop_id and lap_no",
        sourceSheet: sheetName
      });
      skippedRows += 1;
      continue;
    }

    if (!parsedRow.employeeId && parsedRow.employeeName) {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "employee_id",
        message: "Employee ID missing; employee will be matched by name when possible",
        sourceSheet: sheetName
      });
    }

    if (!parsedRow.laptopId && parsedRow.lapNo) {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "laptop_id",
        message: "Serial number missing; lap no will be used for dedup",
        sourceSheet: sheetName
      });
    }

    if (!parsedRow.statusMapped && parsedRow.originalStatus) {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "status",
        message: `Unknown status '${parsedRow.originalStatus}' mapped to ${parsedRow.status}`,
        sourceSheet: sheetName
      });
    }

    parsedRows.push(parsedRow);
  }

  return {
    rows: parsedRows,
    warnings,
    errors,
    rowsDetected,
    skippedRows,
    unmappedColumns
  };
}

function parseFixedSheetRows(
  sheetName: string,
  rows: unknown[][],
  sheetKind: "SALE" | "OLD_LAPTOP"
): ParsedSheet {
  const warnings: ImportWarning[] = [];
  const errors: ImportErrorDetail[] = [];
  const parsedRows: ParsedImportRow[] = [];
  let rowsDetected = 0;
  let skippedRows = 0;

  const firstDataIndex = rows.findIndex((row) =>
    Array.isArray(row) && row.some((cell) => asTrimmedString(cell) !== null)
  );

  for (let rowIndex = Math.max(firstDataIndex, 0); rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    if (!Array.isArray(row) || row.every((cell) => asTrimmedString(cell) === null)) {
      continue;
    }

    rowsDetected += 1;

    const parsedRow =
      sheetKind === "SALE"
        ? parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
            clientCode: CLIENT_CODE_BY_SHEET[sheetKind],
            lapNo: getCellValue(row, 1),
            departmentCode: getCellValue(row, 2),
            employeeName: getCellValue(row, 3),
            ram: getCellValue(row, 4),
            hdd: getCellValue(row, 5),
            model: getCellValue(row, 6),
            brand: getCellValue(row, 7),
            laptopId: getCellValue(row, 8),
            cpu: getCellValue(row, 9),
            purchaseYear: getCellValue(row, 10),
            status: "SALE"
          })
        : parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
            clientCode: CLIENT_CODE_BY_SHEET[sheetKind],
            fromSource: getCellValue(row, 1),
            lapNo: getCellValue(row, 2),
            employeeId: getCellValue(row, 3),
            departmentCode: getCellValue(row, 4),
            employeeName: getCellValue(row, 5),
            status: getCellValue(row, 6),
            issueDate: getCellValue(row, 7),
            station: getCellValue(row, 8),
            ram: getCellValue(row, 9),
            hdd: getCellValue(row, 10),
            model: getCellValue(row, 11),
            brand: getCellValue(row, 12),
            laptopId: getCellValue(row, 13),
            cpu: getCellValue(row, 14),
            purchaseYear: getCellValue(row, 15),
            warranty: getCellValue(row, 16),
            accessories: getCellValue(row, 17),
            monitorScreen: getCellValue(row, 18),
            monitorNo: getCellValue(row, 19)
          });

    const missingFields = findMissingRequiredFields(parsedRow);
    if (missingFields.length > 0) {
      errors.push({
        rowNumber: parsedRow.rowNumber,
        field: missingFields.join(","),
        message: "Missing both laptop_id and lap_no",
        sourceSheet: sheetName
      });
      skippedRows += 1;
      continue;
    }

    if (!parsedRow.employeeId && parsedRow.employeeName && parsedRow.status === "ACTIVE") {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "employee_id",
        message: "Employee ID missing on an assigned asset row",
        sourceSheet: sheetName
      });
    }

    if (!parsedRow.laptopId && parsedRow.lapNo) {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "laptop_id",
        message: "Serial number missing; lap no will be used for dedup",
        sourceSheet: sheetName
      });
    }

    if (!parsedRow.statusMapped && parsedRow.originalStatus) {
      warnings.push({
        rowNumber: parsedRow.rowNumber,
        field: "status",
        message: `Unknown status '${parsedRow.originalStatus}' mapped to ${parsedRow.status}`,
        sourceSheet: sheetName
      });
    }

    parsedRows.push(parsedRow);
  }

  return {
    rows: parsedRows,
    warnings,
    errors,
    rowsDetected,
    skippedRows,
    unmappedColumns: []
  };
}

function parseTemplateRows(
  sheetName: string,
  rows: unknown[][],
  sheetKind:
    | "TEMPLATE_ASSETS"
    | "TEMPLATE_INVOICES"
    | "TEMPLATE_REPAIRS"
    | "TEMPLATE_DISPOSITIONS"
): ParsedSheet {
  const warnings: ImportWarning[] = [];
  const errors: ImportErrorDetail[] = [];
  const parsedRows: ParsedImportRow[] = [];
  let skippedRows = 0;
  let rowsDetected = 0;

  const headerRow = rows[0] ?? [];
  const headerIndex = buildHeaderIndex(headerRow);
  const unmappedColumns = getUnmappedColumns(headerRow, sheetKind);

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    if (!Array.isArray(row) || row.every((cell) => asTrimmedString(cell) === null)) {
      continue;
    }

    rowsDetected += 1;

    const parsedRow =
      sheetKind === "TEMPLATE_ASSETS"
        ? parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
            clientCode: asTrimmedString(getHeaderValue(row, headerIndex, ["CLIENT"])),
            fromSource: getHeaderValue(row, headerIndex, ["SOURCE / FROM"]),
            lapNo: getHeaderValue(row, headerIndex, ["LAPTOP NO"]),
            laptopId: firstNonEmptyString(
              getHeaderValue(row, headerIndex, ["LAPTOP ID"]),
              getHeaderValue(row, headerIndex, ["SERIAL NUMBER"])
            ),
            employeeId: getHeaderValue(row, headerIndex, ["EMPLOYEE ID"]),
            employeeName: getHeaderValue(row, headerIndex, ["EMPLOYEE NAME"]),
            employeeEmail: getHeaderValue(row, headerIndex, ["EMPLOYEE EMAIL"]),
            departmentCode: getHeaderValue(row, headerIndex, ["DEPARTMENT"]),
            status: getHeaderValue(row, headerIndex, ["ASSET STATUS"]),
            issueDate: getHeaderValue(row, headerIndex, ["ISSUE DATE"]),
            station: getHeaderValue(row, headerIndex, ["STATION / LOCATION"]),
            ram: getHeaderValue(row, headerIndex, ["RAM"]),
            hdd: getHeaderValue(row, headerIndex, ["STORAGE"]),
            cpu: getHeaderValue(row, headerIndex, ["PROCESSOR"]),
            brand: getHeaderValue(row, headerIndex, ["BRAND"]),
            model: getHeaderValue(row, headerIndex, ["MODEL"]),
            purchaseYear: getHeaderValue(row, headerIndex, ["PURCHASE YEAR"]),
            warranty: buildWarrantyValue(
              getHeaderValue(row, headerIndex, ["WARRANTY END DATE"]),
              getHeaderValue(row, headerIndex, ["WARRANTY START DATE"])
            ),
            accessories: getHeaderValue(row, headerIndex, ["ACCESSORIES"]),
            monitorScreen: getHeaderValue(row, headerIndex, ["MONITOR DETAILS"]),
            remarks: getHeaderValue(row, headerIndex, ["REMARKS"])
          })
        : sheetKind === "TEMPLATE_INVOICES"
          ? parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
              laptopId: getHeaderValue(row, headerIndex, ["LAPTOP ID"]),
              invoiceRef: getHeaderValue(row, headerIndex, ["INVOICE NUMBER"]),
              vendorName: getHeaderValue(row, headerIndex, ["VENDOR NAME"]),
              issueDate: getHeaderValue(row, headerIndex, ["INVOICE DATE"]),
              invoiceBasic: getHeaderValue(row, headerIndex, ["BASIC AMOUNT"]),
              invoiceGst: getHeaderValue(row, headerIndex, ["GST AMOUNT"]),
              invoiceOther: getHeaderValue(row, headerIndex, ["OTHER CHARGES"]),
              invoiceTotal: getHeaderValue(row, headerIndex, ["TOTAL BILL AMOUNT"]),
              billAmount: getHeaderValue(row, headerIndex, ["TOTAL BILL AMOUNT"]),
              paidAmount: getHeaderValue(row, headerIndex, ["PAID AMOUNT"]),
              paymentDate: getHeaderValue(row, headerIndex, ["PAYMENT DATE"]),
              remarks: getHeaderValue(row, headerIndex, ["REMARKS"])
            })
          : sheetKind === "TEMPLATE_REPAIRS"
            ? parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
                laptopId: getHeaderValue(row, headerIndex, ["LAPTOP ID"]),
                vendorName: getHeaderValue(row, headerIndex, ["VENDOR NAME"]),
                repairIssueDescription: getHeaderValue(row, headerIndex, ["ISSUE DESCRIPTION"]),
                repairStatus: getHeaderValue(row, headerIndex, ["REPAIR STATUS"]),
                issueDate: getHeaderValue(row, headerIndex, ["DISPATCH DATE"]),
                repairExpectedReturnDate: getHeaderValue(row, headerIndex, ["EXPECTED RETURN DATE"]),
                repairActualReturnDate: getHeaderValue(row, headerIndex, ["ACTUAL RETURN DATE"]),
                repairCost: getHeaderValue(row, headerIndex, ["REPAIR COST"]),
                partsReplaced: getHeaderValue(row, headerIndex, ["PARTS REPLACED"]),
                remarks: getHeaderValue(row, headerIndex, ["REMARKS"])
              })
            : parseCommonRow(sheetName, sheetKind, rowIndex + 1, {
                laptopId: getHeaderValue(row, headerIndex, ["LAPTOP ID"]),
                dispositionType: getHeaderValue(row, headerIndex, ["DISPOSITION TYPE"]),
                dispositionDate: getHeaderValue(row, headerIndex, ["DISPOSITION DATE"]),
                dispositionBuyerName: getHeaderValue(row, headerIndex, ["BUYER / SCRAP VENDOR"]),
                vendorName: getHeaderValue(row, headerIndex, ["BUYER / SCRAP VENDOR"]),
                dispositionAmount: getHeaderValue(row, headerIndex, ["SALE AMOUNT"]),
                dispositionApprovalReference: getHeaderValue(row, headerIndex, ["APPROVAL REFERENCE"]),
                remarks: getHeaderValue(row, headerIndex, ["REMARKS"])
              });

    const missingFields = findMissingRequiredFields(parsedRow);
    if (missingFields.length > 0) {
      errors.push({
        rowNumber: parsedRow.rowNumber,
        field: missingFields.join(","),
        message: "Missing both laptop_id and lap_no",
        sourceSheet: sheetName
      });
      skippedRows += 1;
      continue;
    }

    if (sheetKind === "TEMPLATE_REPAIRS") {
      const rawRepairStatus = getHeaderValue(row, headerIndex, ["REPAIR STATUS"]);
      if (asTrimmedString(rawRepairStatus) && !parsedRow.repairStatus) {
        warnings.push({
          rowNumber: parsedRow.rowNumber,
          field: "repair_status",
          message: `Unknown repair status '${String(rawRepairStatus).trim()}'`,
          sourceSheet: sheetName
        });
      }
    }

    if (sheetKind === "TEMPLATE_DISPOSITIONS") {
      const rawDispositionType = getHeaderValue(row, headerIndex, ["DISPOSITION TYPE"]);
      if (asTrimmedString(rawDispositionType) && !parsedRow.dispositionType) {
        warnings.push({
          rowNumber: parsedRow.rowNumber,
          field: "disposition_type",
          message: `Unknown disposition type '${String(rawDispositionType).trim()}'`,
          sourceSheet: sheetName
        });
      }
    }

    parsedRows.push(parsedRow);
  }

  return {
    rows: parsedRows,
    warnings,
    errors,
    rowsDetected,
    skippedRows,
    unmappedColumns
  };
}

function parseRows(
  sheetName: string,
  rows: unknown[][],
  sheetKind: ParsedSheetKind
): ParsedSheet {
  const layout = getSheetLayout(sheetKind);

  if (
    layout === "TEMPLATE_ASSETS" ||
    layout === "TEMPLATE_INVOICES" ||
    layout === "TEMPLATE_REPAIRS" ||
    layout === "TEMPLATE_DISPOSITIONS"
  ) {
    return parseTemplateRows(sheetName, rows, layout);
  }

  if (layout === "MASTER_LIKE" || layout === "ALTER_DOMAS") {
    return parseHeaderSheetRows(sheetName, rows, sheetKind);
  }

  return parseFixedSheetRows(sheetName, rows, sheetKind as "SALE" | "OLD_LAPTOP");
}

function getDataPriority(sheetKind: ImportSheetKind) {
  return DATA_PRIORITY[sheetKind as ParsedSheetKind] ?? Number.MAX_SAFE_INTEGER;
}

function getStatusPriority(sheetKind: ImportSheetKind) {
  return STATUS_PRIORITY[sheetKind as ParsedSheetKind] ?? 0;
}

function isReferenceSheet(sheetKind: ImportSheetKind) {
  return REFERENCE_SHEETS.has(sheetKind);
}

function mergeRows(groupedRows: ParsedImportRow[]) {
  const authoritativeRows = groupedRows.filter((row) => !isReferenceSheet(row.sheetKind));
  const mergeCandidates = authoritativeRows.length > 0 ? authoritativeRows : groupedRows;
  const sortedRows = [...mergeCandidates].sort(
    (left, right) => getDataPriority(left.sheetKind) - getDataPriority(right.sheetKind)
  );
  const mergedRow: ParsedImportRow = {
    ...sortedRows[0],
    sourceReferences: groupedRows.flatMap((row) => row.sourceReferences),
    manualReviewReasons: [...sortedRows[0].manualReviewReasons]
  };

  let mergedStatusPriority = getStatusPriority(mergedRow.sheetKind);

  for (const candidate of sortedRows.slice(1)) {
    const candidateClientPriority = CLIENT_PRIORITY[candidate.clientCode ?? ""] ?? 0;
    const mergedClientPriority = CLIENT_PRIORITY[mergedRow.clientCode ?? ""] ?? 0;

    if (candidateClientPriority > mergedClientPriority && candidate.clientCode) {
      mergedRow.clientCode = candidate.clientCode;
    }

    for (const field of [
      "lapNo",
      "laptopId",
      "employeeId",
      "employeeName",
      "departmentCode",
      "station",
      "issueDate",
      "brand",
      "model",
      "cpu",
      "ram",
      "hdd",
      "purchaseYear",
      "warranty",
      "fromSource",
      "monitorScreen",
      "monitorNo",
      "invoiceRef",
      "invoiceBasic",
      "invoiceOther",
      "invoiceTotal",
      "invoiceGst",
      "billAmount",
      "paidAmount",
      "paymentDate",
      "employeeEmail",
      "vendorName",
      "remarks",
      "repairStatus",
      "repairIssueDescription",
      "repairExpectedReturnDate",
      "repairActualReturnDate",
      "repairCost",
      "partsReplaced",
      "dispositionType",
      "dispositionDate",
      "dispositionBuyerName",
      "dispositionAmount",
      "dispositionApprovalReference"
    ] as const) {
      if (
        (mergedRow[field] === null || mergedRow[field] === undefined) &&
        candidate[field] !== null &&
        candidate[field] !== undefined
      ) {
        (mergedRow as unknown as Record<string, unknown>)[field] = candidate[field];
      }
    }

    if (mergedRow.assetCategory === null && candidate.assetCategory !== null) {
      mergedRow.assetCategory = candidate.assetCategory;
    }

    if (mergedRow.sourceChain.length === 0 && candidate.sourceChain.length > 0) {
      mergedRow.sourceChain = candidate.sourceChain;
    }

    if (mergedRow.accessories.length === 0 && candidate.accessories.length > 0) {
      mergedRow.accessories = candidate.accessories;
    }

    if (getStatusPriority(candidate.sheetKind) > mergedStatusPriority) {
      mergedStatusPriority = getStatusPriority(candidate.sheetKind);
      mergedRow.status = candidate.status;
      mergedRow.statusNote = candidate.statusNote;
      mergedRow.originalStatus = candidate.originalStatus;
      mergedRow.statusMapped = candidate.statusMapped;
    }

    if (
      candidate.employeeId &&
      mergedRow.employeeId &&
      candidate.employeeId !== mergedRow.employeeId
    ) {
      mergedRow.manualReviewReasons.push("Conflicting employee IDs across sheets");
    }

    if (
      candidate.employeeName &&
      mergedRow.employeeName &&
      candidate.employeeName !== mergedRow.employeeName
    ) {
      mergedRow.manualReviewReasons.push("Conflicting employee names across sheets");
    }

    if (
      candidate.status !== mergedRow.status &&
      candidate.originalStatus &&
      mergedRow.originalStatus
    ) {
      mergedRow.manualReviewReasons.push("Conflicting statuses across sheets");
    }

    mergedRow.requiresManualReview =
      mergedRow.requiresManualReview || candidate.requiresManualReview;
    mergedRow.manualReviewReasons.push(...candidate.manualReviewReasons);
  }

  mergedRow.sourceReferences = [...new Set(mergedRow.sourceReferences)];
  mergedRow.manualReviewReasons = [...new Set(mergedRow.manualReviewReasons)];
  mergedRow.requiresManualReview =
    mergedRow.requiresManualReview || mergedRow.manualReviewReasons.length > 0;

  return mergedRow;
}

export function parseWorkbookBuffer(buffer: Buffer, filename: string): ImportParseSummary {
  const workbook = XLSX.read(buffer, {
    cellDates: true,
    type: "buffer"
  });

  const warnings: ImportWarning[] = [];
  const errors: ImportErrorDetail[] = [];
  const parsedCandidates: ParsedImportRow[] = [];
  const sheetSummaries: ImportSheetSummary[] = [];
  const duplicateCountsBySheet = new Map<string, number>();
  const groups = new Map<string, ParsedImportRow[]>();
  const seenLaptopIds = new Set<string>();
  const seenLapNos = new Set<string>();

  let rowsSkipped = 0;
  let totalRowsFound = 0;
  let duplicateSerialNumbers = 0;
  let duplicateLapNumbers = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheetKind = detectSheetKind(sheetName);
    const worksheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      raw: true,
      blankrows: true,
      defval: null
    }) as unknown[][];

    if (
      sheetKind === "SUMMARY" ||
      sheetKind === "UNKNOWN" ||
      sheetKind === "README" ||
      sheetKind === "DROPDOWN_VALUES"
    ) {
      sheetSummaries.push({
        sheetName,
        sheetKind,
        rowsDetected: 0,
        rowsParsed: 0,
        rowsSkipped: 0,
        duplicateRows: 0,
        unknownStatusRows: 0,
        manualReviewRows: 0,
        unmappedColumns: []
      });
      continue;
    }

    const parsedSheet = parseRows(sheetName, matrix, sheetKind);
    warnings.push(...parsedSheet.warnings);
    errors.push(...parsedSheet.errors);
    rowsSkipped += parsedSheet.skippedRows;
    totalRowsFound += parsedSheet.rowsDetected;

    for (const row of parsedSheet.rows) {
      if (row.laptopId) {
        const normalizedLaptopId = row.laptopId.toUpperCase();
        if (seenLaptopIds.has(normalizedLaptopId)) {
          duplicateSerialNumbers += 1;
        } else {
          seenLaptopIds.add(normalizedLaptopId);
        }
      }

      if (row.lapNo) {
        const normalizedLapNo = row.lapNo.toUpperCase();
        if (seenLapNos.has(normalizedLapNo)) {
          duplicateLapNumbers += 1;
        } else {
          seenLapNos.add(normalizedLapNo);
        }
      }

      const duplicateKey = buildDuplicateKey(row);
      if (!duplicateKey) {
        continue;
      }

      const groupedRows = groups.get(duplicateKey) ?? [];
      groupedRows.push(row);
      groups.set(duplicateKey, groupedRows);
      parsedCandidates.push(row);
    }

    sheetSummaries.push({
      sheetName,
      sheetKind,
      rowsDetected: parsedSheet.rowsDetected,
      rowsParsed: parsedSheet.rows.length,
      rowsSkipped: parsedSheet.skippedRows,
      duplicateRows: 0,
      unknownStatusRows: parsedSheet.rows.filter(
        (row) => !row.statusMapped && Boolean(row.originalStatus)
      ).length,
      manualReviewRows: parsedSheet.rows.filter((row) => row.requiresManualReview).length,
      unmappedColumns: parsedSheet.unmappedColumns
    });
  }

  const rows: ParsedImportRow[] = [];
  for (const [duplicateKey, groupedRows] of groups.entries()) {
    if (groupedRows.length > 1) {
      const [, ...duplicates] = [...groupedRows].sort(
        (left, right) => getDataPriority(left.sheetKind) - getDataPriority(right.sheetKind)
      );
      duplicates.forEach((row) => {
        duplicateCountsBySheet.set(
          row.sourceSheet,
          (duplicateCountsBySheet.get(row.sourceSheet) ?? 0) + 1
        );
        warnings.push({
          rowNumber: row.rowNumber,
          field: duplicateKey.startsWith("laptop_id") ? "laptop_id" : "lap_no",
          message: "Duplicate asset row detected in workbook; merged into the preview result",
          sourceSheet: row.sourceSheet
        });
      });
      rowsSkipped += duplicates.length;
    }

    rows.push(mergeRows(groupedRows));
  }

  for (const summary of sheetSummaries) {
    summary.duplicateRows = duplicateCountsBySheet.get(summary.sheetName) ?? 0;
    summary.rowsSkipped += summary.duplicateRows;
  }

  const validation = {
    totalRowsFound,
    validRows: rows.length,
    duplicateSerialNumbers,
    duplicateLaptopIds: duplicateLapNumbers,
    duplicateLapNumbers,
    missingEmployeeId: rows.filter((row) => !row.employeeId && Boolean(row.employeeName)).length,
    missingSerialNumber: rows.filter((row) => !row.laptopId).length,
    unknownStatus: rows.filter((row) => !row.statusMapped && Boolean(row.originalStatus)).length,
    unmappedColumns: [...new Set(sheetSummaries.flatMap((sheet) => sheet.unmappedColumns))],
    rowsRequiringManualReview: rows.filter((row) => row.requiresManualReview).length
  };

  return {
    filename,
    sheetsFound: workbook.SheetNames,
    sheetSummaries,
    validation,
    rowsParsed: rows.length,
    rowsSkipped,
    duplicateRows: rowsSkipped - errors.length,
    missingFieldRows: errors.length,
    rows,
    warnings,
    errors
  };
}
