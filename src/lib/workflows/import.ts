import type {
  AccessoryType,
  AssetCategory,
  AssetAssignment,
  AssetStatus,
  Prisma,
  RepairStatus
} from "@prisma/client";
import { DispositionType, ImportRunStatus, VendorType } from "@prisma/client";

import { buildAuditLogEntry } from "@/lib/audit";
import { db } from "@/lib/db";
import { ImportError } from "@/lib/errors";
import { readImportWorkbookFile } from "@/lib/import/workbook-file";
import { parseWorkbookBuffer } from "@/lib/import/parser";
import type {
  ImportErrorDetail,
  ImportWarning,
  ParsedImportRow
} from "@/types";
import { isActiveAssignmentStatus, parseDateInput } from "@/lib/workflows/shared";

interface ImportCommitResult {
  importRunId: string;
  workbookHash: string;
  rowsParsed: number;
  rowsInserted: number;
  rowsUpdated: number;
  rowsSkipped: number;
  warnings: ImportWarning[];
  errors: ImportErrorDetail[];
}

interface RowImportContext {
  importRunId: string;
  changedBy: string | null;
  clientMap: Map<string, string>;
  departmentCache: Map<string, string>;
  locationCache: Map<string, string>;
  vendorCache: Map<string, string>;
  zenVendorId: string | null;
}

const IMPORT_NOTE_PREFIX = "[IMPORT]";

function hasInvoiceData(row: ParsedImportRow) {
  return [
    row.invoiceRef,
    row.invoiceBasic,
    row.invoiceOther,
    row.invoiceTotal,
    row.invoiceGst,
    row.billAmount,
    row.paidAmount,
    row.paymentDate
  ].some((value) => value !== null && value !== undefined);
}

function buildTraceNote(importRunId: string, row: ParsedImportRow, detail: string) {
  return `${IMPORT_NOTE_PREFIX} ${detail} (${importRunId}) ${row.sourceSheet}#${row.rowNumber}`;
}

function toJsonValue(value: unknown) {
  return value as Prisma.InputJsonValue;
}

function getImportClosureCondition(row: ParsedImportRow) {
  if (row.status === "LOST") {
    return "INCOMPLETE" as const;
  }

  if (row.status === "AT_REPAIR" || row.status === "REPAIR_PENDING") {
    return "DAMAGED" as const;
  }

  return "GOOD" as const;
}

function shouldPersistEmployee(row: ParsedImportRow) {
  if (!row.employeeId && !row.employeeName) {
    return false;
  }

  if (row.sheetKind === "SALE") {
    return false;
  }

  if (row.status === "SOLD" && !row.employeeId) {
    return false;
  }

  return Boolean(row.employeeId) || isActiveAssignmentStatus(row.status) || row.sheetKind === "ALTER_DOMAS";
}

function shouldCreateDisposition(row: ParsedImportRow) {
  return (
    row.dispositionType !== null ||
    row.dispositionDate !== null ||
    row.dispositionBuyerName !== null ||
    row.dispositionAmount !== null ||
    row.sheetKind === "SALE" ||
    row.status === "SOLD" ||
    row.originalStatus?.toUpperCase().includes("SALE") === true
  );
}

function shouldCreateRepair(row: ParsedImportRow) {
  return (
    row.repairIssueDescription !== null ||
    row.repairStatus !== null ||
    row.sheetKind === "ZEN" ||
    row.status === "AT_REPAIR" ||
    row.status === "REPAIR_PENDING"
  );
}

function accessoryTypeFromLabel(label: string): AccessoryType {
  switch (label) {
    case "bag":
      return "BAG";
    case "charger":
      return "CHARGER";
    case "mouse":
      return "MOUSE";
    case "SSD":
      return "SSD";
    case "monitor":
      return "MONITOR";
    case "headset":
      return "HEADSET";
    case "keypad":
      return "KEYPAD";
    default:
      return "OTHER";
  }
}

async function getOrCreateDepartment(
  tx: Prisma.TransactionClient,
  cache: Map<string, string>,
  code: string | null
) {
  if (!code) {
    return null;
  }

  const normalized = code.trim().toUpperCase();
  const cached = cache.get(normalized);
  if (cached) {
    return cached;
  }

  const department = await tx.department.upsert({
    where: { code: normalized },
    update: { name: normalized },
    create: {
      code: normalized,
      name: normalized
    }
  });

  cache.set(normalized, department.id);
  return department.id;
}

async function getOrCreateLocation(
  tx: Prisma.TransactionClient,
  cache: Map<string, string>,
  station: string | null
) {
  if (!station) {
    return null;
  }

  const normalized = station.trim().toUpperCase();
  const cached = cache.get(normalized);
  if (cached) {
    return cached;
  }

  const location = await tx.location.upsert({
    where: { code: normalized },
    update: { city: station.trim() },
    create: {
      code: normalized,
      city: station.trim()
    }
  });

  cache.set(normalized, location.id);
  return location.id;
}

function buildVendorCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

async function getOrCreateBuyerVendor(
  tx: Prisma.TransactionClient,
  cache: Map<string, string>,
  name: string | null
) {
  return getOrCreateVendor(tx, cache, name, VendorType.BUYER);
}

async function getOrCreateVendor(
  tx: Prisma.TransactionClient,
  cache: Map<string, string>,
  name: string | null,
  type: VendorType
) {
  if (!name) {
    return null;
  }

  const code = buildVendorCode(name);
  if (!code) {
    return null;
  }

  const cached = cache.get(code);
  if (cached) {
    return cached;
  }

  const vendor = await tx.vendor.upsert({
    where: { code },
    update: {
      name: name.trim(),
      type
    },
    create: {
      code,
      name: name.trim(),
      type
    }
  });

  cache.set(code, vendor.id);
  return vendor.id;
}

async function hasManualAssetChanges(
  tx: Prisma.TransactionClient,
  assetId: string
) {
  const latestAudit = await tx.auditLog.findFirst({
    where: {
      entityType: "ASSET",
      entityId: assetId
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (!latestAudit) {
    return false;
  }

  return !(latestAudit.notes ?? "").startsWith(IMPORT_NOTE_PREFIX);
}

async function syncAssetSpecification(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  note: string,
  changedBy: string | null
) {
  const existingSpecification = await tx.assetSpecification.findUnique({
    where: { assetId }
  });

  const specification = existingSpecification
    ? await tx.assetSpecification.update({
        where: { assetId },
        data: {
          cpu: row.cpu ?? undefined,
          ram: row.ram ?? undefined,
          hdd: row.hdd ?? undefined,
          purchaseYear: row.purchaseYear ?? undefined,
          warranty: row.warranty ?? undefined,
          monitorScreen: row.monitorScreen ?? undefined,
          monitorNo: row.monitorNo ?? undefined,
          specificationMeta: toJsonValue({
            sourceSheet: row.sourceSheet,
            rowNumber: row.rowNumber
          })
        }
      })
    : await tx.assetSpecification.create({
        data: {
          assetId,
          cpu: row.cpu ?? undefined,
          ram: row.ram ?? undefined,
          hdd: row.hdd ?? undefined,
          purchaseYear: row.purchaseYear ?? undefined,
          warranty: row.warranty ?? undefined,
          monitorScreen: row.monitorScreen ?? undefined,
          monitorNo: row.monitorNo ?? undefined,
          specificationMeta: toJsonValue({
            sourceSheet: row.sourceSheet,
            rowNumber: row.rowNumber
          })
        }
      });

  await tx.auditLog.create({
    data: buildAuditLogEntry(
      "ASSET_SPECIFICATION",
      specification.id,
      existingSpecification ? "UPDATE" : "CREATE",
      {
        changedBy,
        notes: note,
        newValue: toJsonValue({
          assetId,
          cpu: row.cpu,
          ram: row.ram,
          hdd: row.hdd
        })
      }
    )
  });
}

async function syncAccessories(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  note: string,
  changedBy: string | null
) {
  await tx.assetAccessory.updateMany({
    where: {
      assetId,
      isDeleted: false
    },
    data: {
      isDeleted: true
    }
  });

  if (row.accessories.length === 0) {
    return;
  }

  for (const accessory of row.accessories) {
    const createdAccessory = await tx.assetAccessory.create({
      data: {
        assetId,
        type: accessoryTypeFromLabel(accessory),
        label: accessory
      }
    });

    await tx.auditLog.create({
      data: buildAuditLogEntry("ASSET_ACCESSORY", createdAccessory.id, "CREATE", {
        changedBy,
        notes: note,
        newValue: toJsonValue({
          assetId,
          label: accessory
        })
      })
    });
  }
}

async function upsertEmployee(
  tx: Prisma.TransactionClient,
  row: ParsedImportRow,
  clientId: string | null,
  departmentId: string | null,
  locationId: string | null,
  note: string,
  changedBy: string | null
) {
  if (!shouldPersistEmployee(row)) {
    return null;
  }

  const employeePayload = {
    name: row.employeeName ?? row.employeeId ?? "Imported employee",
    clientId: clientId ?? undefined,
    departmentId: departmentId ?? undefined,
    locationId: locationId ?? undefined,
    email: row.employeeEmail ?? undefined
  };

  let existingEmployee =
    row.employeeId
      ? await tx.employee.findUnique({
          where: { employeeId: row.employeeId }
        })
      : row.employeeName
        ? await tx.employee.findFirst({
            where: {
              name: row.employeeName,
              clientId: clientId ?? undefined
            }
          })
        : null;

  const employee = existingEmployee
    ? await tx.employee.update({
        where: { id: existingEmployee.id },
        data: employeePayload
      })
    : await tx.employee.create({
        data: {
          employeeId: row.employeeId ?? undefined,
          ...employeePayload
        }
      });

  await tx.auditLog.create({
    data: buildAuditLogEntry(
      "EMPLOYEE",
      employee.id,
      existingEmployee ? "UPDATE" : "CREATE",
      {
        changedBy,
        notes: note,
        newValue: toJsonValue({
          employeeId: row.employeeId,
          name: employee.name
        })
      }
    )
  });

  return employee;
}

async function syncInvoice(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  note: string,
  changedBy: string | null
) {
  if (!hasInvoiceData(row)) {
    return;
  }

  const existingInvoice = await tx.invoice.findUnique({
    where: { assetId }
  });

  const invoice = existingInvoice
    ? await tx.invoice.update({
        where: { assetId },
        data: {
          invoiceRef: row.invoiceRef ?? undefined,
          basicAmount: row.invoiceBasic ?? undefined,
          otherAmount: row.invoiceOther ?? undefined,
          totalAmount: row.invoiceTotal ?? undefined,
          gstAmount: row.invoiceGst ?? undefined,
          billAmount: row.billAmount ?? undefined,
          paidAmount: row.paidAmount ?? undefined,
          paymentDate: parseDateInput(row.paymentDate)
        }
      })
    : await tx.invoice.create({
        data: {
          assetId,
          invoiceRef: row.invoiceRef ?? undefined,
          basicAmount: row.invoiceBasic ?? undefined,
          otherAmount: row.invoiceOther ?? undefined,
          totalAmount: row.invoiceTotal ?? undefined,
          gstAmount: row.invoiceGst ?? undefined,
          billAmount: row.billAmount ?? undefined,
          paidAmount: row.paidAmount ?? undefined,
          paymentDate: parseDateInput(row.paymentDate)
        }
      });

  await tx.auditLog.create({
    data: buildAuditLogEntry(
      "INVOICE",
      invoice.id,
      existingInvoice ? "UPDATE" : "CREATE",
      {
        changedBy,
        notes: note,
        newValue: toJsonValue({
          assetId,
          invoiceRef: row.invoiceRef,
          totalAmount: row.invoiceTotal
        })
      }
    )
  });
}

async function syncAssignment(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  employeeId: string | null,
  departmentId: string | null,
  locationId: string | null,
  note: string,
  changedBy: string | null
) {
  const closeAssignmentFromImport = async (
    assignment: AssetAssignment,
    detail: string
  ) => {
    const returnDate = parseDateInput(row.issueDate);
    const closureCondition = getImportClosureCondition(row);
    const closureNote = `${note} | assignment closed via import (${detail})`;

    const closedAssignment = await tx.assetAssignment.update({
      where: { id: assignment.id },
      data: {
        isActive: false,
        returnDate,
        returnCondition: closureCondition,
        returnNotes: closureNote
      }
    });

    const returnRecord = await tx.returnRecord.upsert({
      where: { assignmentId: assignment.id },
      update: {
        locationId: locationId ?? assignment.locationId ?? undefined,
        returnDate,
        condition: closureCondition,
        notes: closureNote,
        nextStatus: row.status,
        createdBy: changedBy ?? undefined
      },
      create: {
        assetId,
        assignmentId: assignment.id,
        locationId: locationId ?? assignment.locationId ?? undefined,
        returnDate,
        condition: closureCondition,
        notes: closureNote,
        missingAccessories: [],
        nextStatus: row.status,
        createdBy: changedBy ?? undefined
      }
    });

    await tx.auditLog.createMany({
      data: [
        buildAuditLogEntry("ASSIGNMENT", closedAssignment.id, "RETURN", {
          changedBy,
          oldValue: assignment as unknown as Prisma.InputJsonValue,
          newValue: closedAssignment as unknown as Prisma.InputJsonValue,
          notes: closureNote
        }),
        buildAuditLogEntry("RETURN_RECORD", returnRecord.id, "RETURN", {
          changedBy,
          newValue: returnRecord as unknown as Prisma.InputJsonValue,
          notes: closureNote
        })
      ]
    });
  };

  const existingActiveAssignment = await tx.assetAssignment.findFirst({
    where: {
      assetId,
      isActive: true,
      isDeleted: false
    }
  });

  if (!employeeId || !isActiveAssignmentStatus(row.status)) {
    if (existingActiveAssignment) {
      await closeAssignmentFromImport(existingActiveAssignment, "RETURN");
    }
    return;
  }

  const assignmentPayload = {
    employeeId,
    departmentId: departmentId ?? undefined,
    locationId: locationId ?? undefined,
    issueDate: parseDateInput(row.issueDate),
    station: row.station ?? undefined,
    fromSource: row.fromSource ?? undefined,
    accessoriesSnapshot: toJsonValue(row.accessories)
  };

  let assignment;
  let action: "CREATE" | "UPDATE" | "ASSIGN" = "CREATE";

  if (!existingActiveAssignment) {
    assignment = await tx.assetAssignment.create({
      data: {
        assetId,
        isActive: true,
        ...assignmentPayload
      }
    });
  } else if (existingActiveAssignment.employeeId === employeeId) {
    assignment = await tx.assetAssignment.update({
      where: { id: existingActiveAssignment.id },
      data: assignmentPayload
    });
    action = "UPDATE";
  } else {
    await closeAssignmentFromImport(existingActiveAssignment, "HANDOVER");
    assignment = await tx.assetAssignment.create({
      data: {
        assetId,
        isActive: true,
        ...assignmentPayload
      }
    });
    action = "ASSIGN";
  }

  await tx.auditLog.create({
    data: buildAuditLogEntry("ASSIGNMENT", assignment.id, action, {
      changedBy,
      notes: note,
      newValue: toJsonValue({
        assetId,
        employeeId,
        station: row.station
      })
    })
  });
}

async function syncRepair(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  locationId: string | null,
  vendorCache: Map<string, string>,
  zenVendorId: string | null,
  note: string,
  changedBy: string | null
) {
  if (!shouldCreateRepair(row)) {
    return;
  }

  const repairVendorId =
    row.vendorName
      ? await getOrCreateVendor(tx, vendorCache, row.vendorName, VendorType.REPAIR_PARTNER)
      : zenVendorId;

  const existingRepair = await tx.repairJob.findFirst({
    where: {
      assetId,
      isDeleted: false,
      status: {
        in: ["OPEN", "IN_PROGRESS"] satisfies RepairStatus[]
      }
    }
  });

  const repairPayload = {
    vendorId: repairVendorId ?? zenVendorId ?? undefined,
    locationId: locationId ?? undefined,
    issueDesc:
      row.repairIssueDescription ??
      row.remarks ??
      row.statusNote ??
      row.originalStatus ??
      `Imported from ${row.sourceSheet}`,
    sentDate: parseDateInput(row.issueDate),
    receivedDate: parseDateInput(row.repairActualReturnDate),
    status: row.repairStatus ?? ("OPEN" as const),
    repairCost: row.repairCost ?? undefined,
    partsUsed: row.partsReplaced ?? undefined,
    notes: row.remarks ?? `${row.sourceSheet}#${row.rowNumber}`
  };

  const repair = existingRepair
    ? await tx.repairJob.update({
        where: { id: existingRepair.id },
        data: repairPayload
      })
    : await tx.repairJob.create({
        data: {
          assetId,
          ...repairPayload
        }
      });

  await tx.auditLog.create({
    data: buildAuditLogEntry(
      "REPAIR",
      repair.id,
      existingRepair ? "UPDATE" : "CREATE",
      {
        changedBy,
        notes: note,
        newValue: toJsonValue({
          assetId,
          issueDesc: repair.issueDesc,
          sentDate: row.issueDate
        })
      }
    )
  });
}

async function syncDisposition(
  tx: Prisma.TransactionClient,
  assetId: string,
  row: ParsedImportRow,
  vendorCache: Map<string, string>,
  zenVendorId: string | null,
  note: string,
  changedBy: string | null
) {
  if (!shouldCreateDisposition(row)) {
    return;
  }

  const type =
    row.dispositionType ??
    (row.status === "DECOMMISSIONED"
      ? DispositionType.SCRAP
      : DispositionType.SALE);

  const vendorId =
    row.dispositionBuyerName?.toUpperCase().includes("ZEN") === true ||
    row.vendorName?.toUpperCase().includes("ZEN") === true ||
    row.employeeName?.toUpperCase().includes("ZEN") === true
      ? zenVendorId
      : await getOrCreateBuyerVendor(
          tx,
          vendorCache,
          row.dispositionBuyerName ?? row.vendorName ?? row.employeeName
        );

  const existingDisposition = await tx.dispositionRecord.findFirst({
    where: {
      assetId,
      type,
      isDeleted: false
    }
  });

  const disposition = existingDisposition
    ? await tx.dispositionRecord.update({
        where: { id: existingDisposition.id },
        data: {
          vendorId: vendorId ?? undefined,
          buyerName: row.dispositionBuyerName ?? row.vendorName ?? row.employeeName ?? undefined,
          effectiveDate: parseDateInput(row.dispositionDate ?? row.issueDate),
          amount: row.dispositionAmount ?? undefined,
          reason: row.dispositionApprovalReference ?? undefined,
          notes: row.remarks ?? `${row.sourceSheet}#${row.rowNumber}`
        }
      })
    : await tx.dispositionRecord.create({
        data: {
          assetId,
          vendorId: vendorId ?? undefined,
          type,
          buyerName: row.dispositionBuyerName ?? row.vendorName ?? row.employeeName ?? undefined,
          effectiveDate: parseDateInput(row.dispositionDate ?? row.issueDate),
          amount: row.dispositionAmount ?? undefined,
          reason: row.dispositionApprovalReference ?? undefined,
          notes: row.remarks ?? `${row.sourceSheet}#${row.rowNumber}`
        }
      });

  await tx.auditLog.create({
    data: buildAuditLogEntry(
      "DISPOSITION",
      disposition.id,
      existingDisposition ? "UPDATE" : "CREATE",
      {
          changedBy,
          notes: note,
          newValue: toJsonValue({
            assetId,
            buyerName: row.dispositionBuyerName ?? row.vendorName ?? row.employeeName,
            type
          })
        }
      )
  });
}

async function processImportRow(
  row: ParsedImportRow,
  context: RowImportContext
) {
  return db.$transaction(async (tx) => {
    const traceNote = buildTraceNote(context.importRunId, row, "ROW");
    const departmentId = await getOrCreateDepartment(
      tx,
      context.departmentCache,
      row.departmentCode
    );
    const locationId = await getOrCreateLocation(tx, context.locationCache, row.station);
    const clientId = row.clientCode ? context.clientMap.get(row.clientCode) ?? null : null;

    const existingAsset = await tx.asset.findFirst({
      where: {
        OR: [
          row.laptopId ? { laptopId: row.laptopId } : undefined,
          row.lapNo ? { lapNo: row.lapNo } : undefined
        ].filter(Boolean) as Prisma.AssetWhereInput[]
      }
    });

    if (existingAsset && (await hasManualAssetChanges(tx, existingAsset.id))) {
      return {
        inserted: 0,
        updated: 0,
        skipped: 1,
        warnings: [
          {
            rowNumber: row.rowNumber,
            field: "asset",
            message: "Skipped because the asset has newer manual updates",
            sourceSheet: row.sourceSheet
          } satisfies ImportWarning
        ],
        errors: [] as ImportErrorDetail[]
      };
    }

    const effectiveLapNo =
      row.lapNo ?? `IMPORT-${context.importRunId.slice(0, 8)}-${row.rowNumber}`;
    const assetPayload = {
      lapNo: effectiveLapNo,
      assetCategory: (row.assetCategory ?? "STANDARD") as AssetCategory,
      laptopId: row.laptopId ?? undefined,
      clientId: clientId ?? undefined,
      brand: row.brand ?? undefined,
      model: row.model ?? undefined,
      cpu: row.cpu ?? undefined,
      ram: row.ram ?? undefined,
      hdd: row.hdd ?? undefined,
      purchaseYear: row.purchaseYear ?? undefined,
      warranty: row.warranty ?? undefined,
      status: row.status as AssetStatus,
      statusNote: row.statusNote ?? row.remarks ?? undefined,
      fromSource: row.fromSource ?? undefined,
      sourceChain: toJsonValue(row.sourceChain),
      accessories: toJsonValue(row.accessories),
      monitorScreen: row.monitorScreen ?? undefined,
      monitorNo: row.monitorNo ?? undefined
    };

    const asset = existingAsset
      ? await tx.asset.update({
          where: { id: existingAsset.id },
          data: assetPayload
        })
      : await tx.asset.create({
          data: assetPayload
        });

    await tx.auditLog.create({
      data: buildAuditLogEntry(
        "ASSET",
        asset.id,
        existingAsset ? "UPDATE" : "CREATE",
        {
          changedBy: context.changedBy,
          notes: traceNote,
          oldValue: existingAsset
            ? toJsonValue({
                status: existingAsset.status,
                clientId: existingAsset.clientId
              })
            : undefined,
          newValue: toJsonValue({
            lapNo: asset.lapNo,
            laptopId: asset.laptopId,
            status: asset.status,
            sourceSheet: row.sourceSheet,
            rowNumber: row.rowNumber
          })
        }
      )
    });

    await syncAssetSpecification(tx, asset.id, row, traceNote, context.changedBy);
    await syncAccessories(tx, asset.id, row, traceNote, context.changedBy);
    await syncInvoice(tx, asset.id, row, traceNote, context.changedBy);

    const employee = await upsertEmployee(
      tx,
      row,
      clientId,
      departmentId,
      locationId,
      traceNote,
      context.changedBy
    );

    await syncAssignment(
      tx,
      asset.id,
      row,
      employee?.id ?? null,
      departmentId,
      locationId,
      traceNote,
      context.changedBy
    );

    await syncRepair(
      tx,
      asset.id,
      row,
      locationId,
      context.vendorCache,
      context.zenVendorId,
      traceNote,
      context.changedBy
    );

    await syncDisposition(
      tx,
      asset.id,
      row,
      context.vendorCache,
      context.zenVendorId,
      traceNote,
      context.changedBy
    );

    return {
      inserted: existingAsset ? 0 : 1,
      updated: existingAsset ? 1 : 0,
      skipped: 0,
      warnings: [] as ImportWarning[],
      errors: [] as ImportErrorDetail[]
    };
  });
}

async function getClientMap() {
  const clients = await db.client.findMany({
    where: {
      isDeleted: false
    }
  });

  return new Map(clients.map((client) => [client.code, client.id]));
}

export async function previewImportFile(file: File) {
  const workbook = await readImportWorkbookFile(file);
  const summary = parseWorkbookBuffer(workbook.buffer, workbook.filename);
  const existingRun = await db.importRun.findFirst({
    where: {
      workbookHash: workbook.workbookHash,
      isDeleted: false,
      status: {
        in: [ImportRunStatus.RUNNING, ImportRunStatus.COMPLETE]
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return {
    ...summary,
    workbookHash: workbook.workbookHash,
    duplicateImportRun: existingRun
      ? {
          id: existingRun.id,
          filename: existingRun.filename,
          status: existingRun.status,
          completedAt: existingRun.completedAt
        }
      : null
  };
}

export async function commitImportFile(
  file: File,
  changedBy?: string | null,
  options?: { force?: boolean }
): Promise<ImportCommitResult> {
  const workbook = await readImportWorkbookFile(file);
  const summary = parseWorkbookBuffer(workbook.buffer, workbook.filename);
  const clientMap = await getClientMap();

  const zenVendor = await db.vendor.findUnique({
    where: { code: "ZEN" }
  });

  const existingRun = await db.importRun.findFirst({
    where: {
      workbookHash: workbook.workbookHash,
      isDeleted: false,
      status: {
        in: [ImportRunStatus.RUNNING, ImportRunStatus.COMPLETE]
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (existingRun && !options?.force) {
    throw new ImportError(
      `This workbook was already imported as run ${existingRun.id}. Re-submit with force=true to import the same workbook again.`,
      "DUPLICATE_WORKBOOK_IMPORT"
    );
  }

  const importRun = await db.importRun.create({
    data: {
      filename: workbook.filename,
      workbookHash: workbook.workbookHash,
      sheetsFound: summary.sheetsFound as unknown as Prisma.InputJsonValue,
      rowsParsed: summary.rowsParsed,
      rowsInserted: 0,
      rowsUpdated: 0,
      rowsSkipped: summary.rowsSkipped,
      warnings: summary.warnings as unknown as Prisma.InputJsonValue,
      errors: summary.errors as unknown as Prisma.InputJsonValue,
      status: ImportRunStatus.RUNNING
    }
  });

  const warnings: ImportWarning[] = [...summary.warnings];
  const errors: ImportErrorDetail[] = [...summary.errors];
  const departmentCache = new Map<string, string>();
  const locationCache = new Map<string, string>();
  const vendorCache = new Map<string, string>();

  let rowsInserted = 0;
  let rowsUpdated = 0;
  let rowsSkipped = summary.rowsSkipped;

  for (const row of summary.rows) {
    try {
      const result = await processImportRow(row, {
        importRunId: importRun.id,
        changedBy: changedBy ?? null,
        clientMap,
        departmentCache,
        locationCache,
        vendorCache,
        zenVendorId: zenVendor?.id ?? null
      });

      rowsInserted += result.inserted;
      rowsUpdated += result.updated;
      rowsSkipped += result.skipped;
      warnings.push(...result.warnings);
      errors.push(...result.errors);
    } catch (error) {
      rowsSkipped += 1;
      errors.push({
        rowNumber: row.rowNumber,
        field: "row",
        message: error instanceof Error ? error.message : "Failed to import row",
        sourceSheet: row.sourceSheet
      });
    }
  }

  const finalStatus =
    rowsInserted === 0 && rowsUpdated === 0 && errors.length > 0
      ? ImportRunStatus.FAILED
      : ImportRunStatus.COMPLETE;

  await db.importRun.update({
    where: { id: importRun.id },
    data: {
      rowsInserted,
      rowsUpdated,
      rowsSkipped,
      warnings: warnings as unknown as Prisma.InputJsonValue,
      errors: errors as unknown as Prisma.InputJsonValue,
      status: finalStatus,
      completedAt: new Date()
    }
  });

  await db.auditLog.create({
    data: buildAuditLogEntry("IMPORT_RUN", importRun.id, "IMPORT", {
      changedBy: changedBy ?? null,
      notes: `${IMPORT_NOTE_PREFIX} workbook commit`,
      newValue: toJsonValue({
        filename: workbook.filename,
        workbookHash: workbook.workbookHash,
        rowsParsed: summary.rowsParsed,
        rowsInserted,
        rowsUpdated,
        rowsSkipped
      })
    })
  });

  return {
    importRunId: importRun.id,
    workbookHash: workbook.workbookHash,
    rowsParsed: summary.rowsParsed,
    rowsInserted,
    rowsUpdated,
    rowsSkipped,
    warnings,
    errors
  };
}
