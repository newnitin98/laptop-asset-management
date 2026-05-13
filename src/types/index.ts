export const ASSET_STATUSES = [
  "ACTIVE",
  "READY_DISPATCH",
  "PENDING_CLEARANCE",
  "IN_TRANSIT",
  "AT_REPAIR",
  "REPAIR_PENDING",
  "HOLD",
  "SOLD",
  "LOST",
  "DECOMMISSIONED",
  "CLIENT_ASSIGNED"
] as const;

export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_CATEGORIES = [
  "STANDARD",
  "OLD",
  "INVENTORY",
  "ALTER_DOMAS",
  "REFURB"
] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const RETURN_CONDITIONS = ["GOOD", "DAMAGED", "INCOMPLETE"] as const;
export type ReturnCondition = (typeof RETURN_CONDITIONS)[number];

export const REPAIR_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "CANNOT_REPAIR"
] as const;

export type RepairStatus = (typeof REPAIR_STATUSES)[number];

export const DISPOSITION_TYPES = ["SALE", "SCRAP"] as const;
export type DispositionType = (typeof DISPOSITION_TYPES)[number];

export const IMPORT_RUN_STATUSES = [
  "PENDING",
  "RUNNING",
  "COMPLETE",
  "FAILED"
] as const;

export type ImportRunStatus = (typeof IMPORT_RUN_STATUSES)[number];

export interface ApiResponse<T> {
  data: T | null;
  error: {
    code: string;
    message: string;
  } | null;
  meta: Record<string, unknown> | null;
}

export interface ClientRecord {
  id: string;
  code: string;
  name: string;
  type: string;
  contactEmail?: string | null;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
}

export interface LocationRecord {
  id: string;
  code: string;
  city: string;
  region?: string | null;
  country?: string | null;
}

export interface VendorRecord {
  id: string;
  code: string;
  name: string;
  type: string;
}

export interface EmployeeRecord {
  id: string;
  employeeId?: string | null;
  name: string;
  email?: string | null;
  isActive: boolean;
  client?: ClientRecord | null;
  department?: DepartmentRecord | null;
  location?: LocationRecord | null;
  _count?: {
    assignments: number;
  };
}

export interface AssetAssignmentRecord {
  id: string;
  assetId: string;
  employeeId?: string | null;
  issueDate?: string | null;
  returnDate?: string | null;
  station?: string | null;
  fromSource?: string | null;
  isActive: boolean;
  returnCondition?: ReturnCondition | null;
  returnNotes?: string | null;
  employee?: EmployeeRecord | null;
  department?: DepartmentRecord | null;
  location?: LocationRecord | null;
}

export interface InvoiceRecord {
  id: string;
  assetId: string;
  invoiceRef?: string | null;
  basicAmount?: number | string | null;
  otherAmount?: number | string | null;
  totalAmount?: number | string | null;
  gstAmount?: number | string | null;
  billAmount?: number | string | null;
  paidAmount?: number | string | null;
  paymentDate?: string | null;
  asset?: AssetRecord | null;
}

export interface ReturnRecord {
  id: string;
  assetId: string;
  assignmentId: string;
  returnDate?: string | null;
  condition: ReturnCondition;
  notes?: string | null;
  nextStatus: AssetStatus;
}

export interface RepairJobRecord {
  id: string;
  assetId: string;
  vendorId?: string | null;
  locationId?: string | null;
  issueDesc: string;
  partsUsed?: string | null;
  sentDate?: string | null;
  receivedDate?: string | null;
  status: RepairStatus;
  repairCost?: number | string | null;
  notes?: string | null;
  asset?: AssetRecord | null;
  vendor?: VendorRecord | null;
  location?: LocationRecord | null;
}

export interface DispositionRecord {
  id: string;
  assetId: string;
  vendorId?: string | null;
  type: DispositionType;
  effectiveDate?: string | null;
  buyerName?: string | null;
  amount?: number | string | null;
  reason?: string | null;
  notes?: string | null;
  asset?: AssetRecord | null;
  vendor?: VendorRecord | null;
}

export interface DocumentRecord {
  id: string;
  title: string;
  fileName: string;
  mimeType?: string | null;
  storagePath: string;
}

export interface AssetRecord {
  id: string;
  lapNo: string;
  assetCategory: AssetCategory;
  laptopId?: string | null;
  brand?: string | null;
  model?: string | null;
  cpu?: string | null;
  ram?: string | null;
  hdd?: string | null;
  purchaseYear?: string | null;
  warranty?: string | null;
  status: AssetStatus;
  statusNote?: string | null;
  fromSource?: string | null;
  sourceChain?: string[] | null;
  accessories?: string[] | null;
  monitorScreen?: string | null;
  monitorNo?: string | null;
  client?: ClientRecord | null;
  assignments?: AssetAssignmentRecord[];
  repairs?: RepairJobRecord[];
  returns?: ReturnRecord[];
  dispositions?: DispositionRecord[];
  invoice?: InvoiceRecord | null;
  documents?: DocumentRecord[];
}

export interface ImportRunRecord {
  id: string;
  filename?: string | null;
  rowsParsed: number;
  rowsInserted: number;
  rowsUpdated: number;
  rowsSkipped: number;
  status: ImportRunStatus;
  createdAt: string;
  completedAt?: string | null;
}

export interface AuditLogRecord {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  changedBy?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface DashboardSummaryRecord {
  totalAssets: number;
  activeAssignments: number;
  readyDispatch: number;
  atRepair: number;
  fleetByClient: Array<{
    name: string;
    count: number;
  }>;
}

export interface ImportWarning {
  rowNumber: number;
  field: string;
  message: string;
  sourceSheet?: string;
}

export interface ImportErrorDetail {
  rowNumber: number;
  field: string;
  message: string;
  sourceSheet?: string;
}

export const IMPORT_SHEET_KINDS = [
  "MASTER",
  "ACTION",
  "MAC",
  "AMD_OFFICE",
  "ZEN",
  "ALTER_DOMAS",
  "TESSELL",
  "JUPITOR",
  "KINECTIVE",
  "SALE",
  "OLD_LAPTOP",
  "OS",
  "TEMPLATE_ASSETS",
  "TEMPLATE_INVOICES",
  "TEMPLATE_REPAIRS",
  "TEMPLATE_DISPOSITIONS",
  "README",
  "DROPDOWN_VALUES",
  "SUMMARY",
  "UNKNOWN"
] as const;

export type ImportSheetKind = (typeof IMPORT_SHEET_KINDS)[number];

export interface ImportSheetSummary {
  sheetName: string;
  sheetKind: ImportSheetKind;
  rowsDetected: number;
  rowsParsed: number;
  rowsSkipped: number;
  duplicateRows: number;
  unknownStatusRows: number;
  manualReviewRows: number;
  unmappedColumns: string[];
}

export interface ImportValidationSummary {
  totalRowsFound: number;
  validRows: number;
  duplicateSerialNumbers: number;
  duplicateLaptopIds: number;
  duplicateLapNumbers: number;
  missingEmployeeId: number;
  missingSerialNumber: number;
  unknownStatus: number;
  unmappedColumns: string[];
  rowsRequiringManualReview: number;
}

export interface ParsedImportRow {
  rowNumber: number;
  sourceSheet: string;
  sheetKind: ImportSheetKind;
  clientCode: string | null;
  lapNo: string | null;
  assetCategory: AssetCategory | null;
  laptopId: string | null;
  employeeId: string | null;
  employeeName: string | null;
  departmentCode: string | null;
  station: string | null;
  originalStatus: string | null;
  status: AssetStatus;
  statusNote: string | null;
  statusMapped: boolean;
  issueDate: string | null;
  brand: string | null;
  model: string | null;
  cpu: string | null;
  ram: string | null;
  hdd: string | null;
  purchaseYear: string | null;
  warranty: string | null;
  fromSource: string | null;
  sourceChain: string[];
  accessories: string[];
  monitorScreen: string | null;
  monitorNo: string | null;
  invoiceRef: string | null;
  invoiceBasic: number | null;
  invoiceOther: number | null;
  invoiceTotal: number | null;
  invoiceGst: number | null;
  billAmount: number | null;
  paidAmount: number | null;
  paymentDate: string | null;
  employeeEmail: string | null;
  vendorName: string | null;
  remarks: string | null;
  repairStatus: RepairStatus | null;
  repairIssueDescription: string | null;
  repairExpectedReturnDate: string | null;
  repairActualReturnDate: string | null;
  repairCost: number | null;
  partsReplaced: string | null;
  dispositionType: DispositionType | null;
  dispositionDate: string | null;
  dispositionBuyerName: string | null;
  dispositionAmount: number | null;
  dispositionApprovalReference: string | null;
  sourceReferences: string[];
  requiresManualReview: boolean;
  manualReviewReasons: string[];
}

export interface ImportParseSummary {
  filename: string;
  sheetsFound: string[];
  sheetSummaries: ImportSheetSummary[];
  validation: ImportValidationSummary;
  rowsParsed: number;
  rowsSkipped: number;
  duplicateRows: number;
  missingFieldRows: number;
  rows: ParsedImportRow[];
  warnings: ImportWarning[];
  errors: ImportErrorDetail[];
}
