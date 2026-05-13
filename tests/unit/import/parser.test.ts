import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";

import { parseWorkbookBuffer } from "@/lib/import/parser";
import { masterSheetRows } from "../../fixtures/sample-rows";

function buildWorkbookBuffer() {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet(masterSheetRows);
  XLSX.utils.book_append_sheet(workbook, worksheet, "MASTER");
  const skippedSheet = XLSX.utils.aoa_to_sheet([["summary"]]);
  XLSX.utils.book_append_sheet(workbook, skippedSheet, "SUMMARY");

  return XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx"
  }) as Buffer;
}

describe("parseWorkbookBuffer", () => {
  it("parses valid rows and collects duplicate and missing field issues", () => {
    const summary = parseWorkbookBuffer(buildWorkbookBuffer(), "sample.xlsx");

    expect(summary.filename).toBe("sample.xlsx");
    expect(summary.sheetsFound).toEqual(["MASTER", "SUMMARY"]);
    expect(summary.rowsParsed).toBe(2);
    expect(summary.rowsSkipped).toBe(2);
    expect(summary.duplicateRows).toBe(1);
    expect(summary.missingFieldRows).toBe(1);
    expect(summary.validation.totalRowsFound).toBe(4);
    expect(summary.validation.validRows).toBe(2);
    expect(summary.validation.duplicateSerialNumbers).toBe(1);
    expect(summary.validation.missingEmployeeId).toBe(0);
    expect(summary.sheetSummaries).toHaveLength(2);
    expect(summary.errors).toHaveLength(1);
    expect(summary.warnings).toHaveLength(1);
  });

  it("normalizes parsed asset fields from the workbook", () => {
    const summary = parseWorkbookBuffer(buildWorkbookBuffer(), "sample.xlsx");
    const firstRow = summary.rows[0];
    const secondRow = summary.rows[1];

    expect(firstRow.sourceChain).toEqual(["AMZ", "soneji", "Pranav", "AMD Office"]);
    expect(firstRow.accessories).toEqual(["bag", "headset", "RAM upgrade"]);
    expect(firstRow.status).toBe("ACTIVE");
    expect(firstRow.statusMapped).toBe(true);
    expect(firstRow.assetCategory).toBe("STANDARD");
    expect(firstRow.invoiceTotal).toBe(51000);

    expect(secondRow.status).toBe("PENDING_CLEARANCE");
    expect(secondRow.employeeName).toBeNull();
    expect(secondRow.accessories).toEqual(["mouse", "SSD"]);
    expect(secondRow.requiresManualReview).toBe(false);
  });
});
