import { describe, expect, it } from "vitest";

import { normalizeStatus } from "@/lib/import/status-map";

describe("normalizeStatus", () => {
  it("maps known statuses to canonical enum values", () => {
    expect(
      normalizeStatus({
        rawStatus: "OK IN USE",
        employeeId: "ITPL-1",
        employeeName: "Jane Doe",
        sheetKind: "MASTER"
      })
    ).toEqual({
      status: "ACTIVE",
      statusNote: null,
      isMapped: true,
      normalizedKey: "OK IN USE",
      requiresManualReview: false,
      reviewReasons: []
    });

    expect(
      normalizeStatus({
        rawStatus: "READY For Dispatch after clearance",
        sheetKind: "MASTER"
      })
    ).toEqual({
      status: "PENDING_CLEARANCE",
      statusNote: "READY For Dispatch after clearance",
      isMapped: true,
      normalizedKey: "READY FOR DISPATCH AFTER CLEARANCE",
      requiresManualReview: false,
      reviewReasons: []
    });
  });

  it("uses assignee context for OK rows and flags unknown values for manual review", () => {
    expect(
      normalizeStatus({
        rawStatus: "OK",
        sheetKind: "MASTER"
      })
    ).toEqual({
      status: "READY_DISPATCH",
      statusNote: null,
      isMapped: true,
      normalizedKey: "OK",
      requiresManualReview: false,
      reviewReasons: []
    });

    expect(
      normalizeStatus({
        rawStatus: "Needs BIOS check",
        employeeName: "Jane Doe",
        sheetKind: "MASTER"
      })
    ).toEqual({
      status: "ACTIVE",
      statusNote: "Needs BIOS check",
      isMapped: false,
      normalizedKey: "NEEDS BIOS CHECK",
      requiresManualReview: true,
      reviewReasons: ["Unknown status 'Needs BIOS check'"]
    });
  });

  it("handles empty input safely", () => {
    expect(
      normalizeStatus({
        rawStatus: ""
      })
    ).toEqual({
      status: "READY_DISPATCH",
      statusNote: null,
      isMapped: false,
      normalizedKey: null,
      requiresManualReview: false,
      reviewReasons: []
    });
  });
});
