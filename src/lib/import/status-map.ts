import type { AssetStatus, ImportSheetKind } from "@/types";

const EXACT_STATUS_MAP: Record<string, AssetStatus> = {
  "ACTIVE": "ACTIVE",
  "LOST": "LOST",
  "READY_DISPATCH": "READY_DISPATCH",
  "READY FOR DISPATCH": "READY_DISPATCH",
  "READY FOR DESPATCH": "READY_DISPATCH",
  "READY FOR DESPETCH": "READY_DISPATCH",
  "READY FOR DISP": "READY_DISPATCH",
  "PENDING_CLEARANCE": "PENDING_CLEARANCE",
  "READY FOR DISPATCH AFTER CLEARANCE": "PENDING_CLEARANCE",
  "READY FOR DISPATCH AFTER CLEARANCE.": "PENDING_CLEARANCE",
  "READY FOR DISPATCH AFTER CLEARANCE # ALL": "PENDING_CLEARANCE",
  "NEED CLEAN UP FROM IT TEAM": "PENDING_CLEARANCE",
  "IN_TRANSIT": "IN_TRANSIT",
  "SHIPPED FROM AMD OFFICE": "IN_TRANSIT",
  "SHIPPED TO ALTER DOMAS OFFICE": "IN_TRANSIT",
  "IN TRANSIT": "IN_TRANSIT",
  "AT_REPAIR": "AT_REPAIR",
  "AT ZEN AND SALE": "AT_REPAIR",
  "AT ZEN AND SALE/USE SPAIR PARTS": "AT_REPAIR",
  "AT ZEN -SCREEN HANGING ISSUE/SALE": "AT_REPAIR",
  "AT ZEN / MULTIPLE TIME START": "AT_REPAIR",
  "AT ZEN / CAMERA ISSUE, SYSTEM LAG": "AT_REPAIR",
  "SHIP TO ZEN": "AT_REPAIR",
  "SHIP TO ZEN FOR REPAIR": "AT_REPAIR",
  "SEND TO ZEN FOR REPAIR": "AT_REPAIR",
  "TRANSFER TO ZEN": "AT_REPAIR",
  "TO BE SHIP ZEN / MOTHERBOARD ISSUE": "AT_REPAIR",
  "TO BE SHIP ZEN / SERVICE": "AT_REPAIR",
  "TO BE SHIP ZEN / KEY BOARD ISSUE": "AT_REPAIR",
  "TO BE SHIP ZEN / CHARGING ISSUE": "AT_REPAIR",
  "DESPETCHED BY /ZEN": "AT_REPAIR",
  "RECIVED FOR REPAIR # JUPITER": "AT_REPAIR",
  "REPAIR_PENDING": "REPAIR_PENDING",
  "NEED TO REPAIR": "REPAIR_PENDING",
  "NEEDS TO REPAIR": "REPAIR_PENDING",
  "NEED TO REPAIR SOS": "REPAIR_PENDING",
  "NOT WORKING": "REPAIR_PENDING",
  "NOT  WORKING": "REPAIR_PENDING",
  "REPAIR IN AMD": "REPAIR_PENDING",
  "UNDER PROCESS FOR REPAIR": "REPAIR_PENDING",
  "REPAIR-NOT WORKING-HOME": "REPAIR_PENDING",
  "HEATING PROBLEM-OFF": "REPAIR_PENDING",
  "SLOW NESS": "REPAIR_PENDING",
  "SLOWNESS AND FREEZING ISSUE": "REPAIR_PENDING",
  "HOLD": "HOLD",
  "NAVIN HANDOVER DHAIRYA CANADA # HOLD": "HOLD",
  "DISCUSS FOR PICK UP # HOLD": "HOLD",
  "DO NOT TRANSFER NOW": "HOLD",
  "WILL SEND IT BACK AFTER GETTING THE REPLACEMENT LAPTOP": "HOLD",
  "RAGHAVENDRA WILL REPLACE HIS DEVICE WITH THIS": "HOLD",
  "VERIFY AND SALE": "HOLD",
  "CLIENT_ASSIGNED": "CLIENT_ASSIGNED",
  "TESSELL LAPTOP": "CLIENT_ASSIGNED",
  "TESSELL - LAPTOP": "CLIENT_ASSIGNED",
  "INTUITIVE .CLOUD INDIA": "CLIENT_ASSIGNED",
  "SOLD": "SOLD",
  "DECOMMISSIONED": "DECOMMISSIONED"
};

function normalizeKey(value: string) {
  return value.replace(/\s+/g, " ").trim().toUpperCase();
}

function hasAssignee(employeeId?: string | null, employeeName?: string | null) {
  return Boolean(employeeId?.trim() || employeeName?.trim());
}

function buildDefaultStatus(employeeId?: string | null, employeeName?: string | null) {
  return hasAssignee(employeeId, employeeName) ? "ACTIVE" : "READY_DISPATCH";
}

function buildStatusNote(rawStatus: string, status: AssetStatus) {
  return status === "ACTIVE" || status === "READY_DISPATCH"
    ? null
    : rawStatus.trim();
}

export interface StatusNormalizationContext {
  rawStatus: string | null | undefined;
  employeeId?: string | null;
  employeeName?: string | null;
  sheetKind?: ImportSheetKind;
}

export interface StatusNormalizationResult {
  status: AssetStatus;
  statusNote: string | null;
  isMapped: boolean;
  normalizedKey: string | null;
  requiresManualReview: boolean;
  reviewReasons: string[];
}

export function normalizeStatus({
  rawStatus,
  employeeId,
  employeeName,
  sheetKind
}: StatusNormalizationContext): StatusNormalizationResult {
  if (!rawStatus || !rawStatus.trim()) {
    return {
      status: buildDefaultStatus(employeeId, employeeName),
      statusNote: null,
      isMapped: false,
      normalizedKey: null,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  const normalizedKey = normalizeKey(rawStatus);
  const exactMatch = EXACT_STATUS_MAP[normalizedKey];
  if (exactMatch) {
    return {
      status: exactMatch,
      statusNote: buildStatusNote(rawStatus, exactMatch),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey === "OK" ||
    normalizedKey === "OK +" ||
    normalizedKey.startsWith("OK") ||
    normalizedKey.startsWith("0K") ||
    normalizedKey.includes("OK IN USE")
  ) {
    const status = buildDefaultStatus(employeeId, employeeName);
    return {
      status,
      statusNote: null,
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey.includes("READY FOR DISP") ||
    normalizedKey.includes("READY FOR DESP") ||
    normalizedKey.includes("READY FOR DISPATCH")
  ) {
    const status = normalizedKey.includes("CLEARANCE")
      ? "PENDING_CLEARANCE"
      : "READY_DISPATCH";
    return {
      status,
      statusNote: buildStatusNote(rawStatus, status),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey.includes("TO SHIP") ||
    normalizedKey.includes("TO BE DESP TO MITESH") ||
    normalizedKey.includes("HAS TO BE SHIPPED TO MITESH") ||
    normalizedKey.includes("RANJIT WOULD BE SHIPPING") ||
    normalizedKey.includes("SHIPPED BY") ||
    normalizedKey.includes("DESP.ED FR") ||
    normalizedKey.includes("TRANSFER TO MITESH") ||
    normalizedKey.includes("WILL HANDOVER TOMORROW") ||
    normalizedKey.includes("WILL BRING BACK") ||
    normalizedKey === "PICK UP"
  ) {
    if (normalizedKey.includes("ZEN")) {
      return {
        status: "AT_REPAIR",
        statusNote: rawStatus.trim(),
        isMapped: true,
        normalizedKey,
        requiresManualReview: false,
        reviewReasons: []
      };
    }

    return {
      status: "IN_TRANSIT",
      statusNote: rawStatus.trim(),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey.includes("ZEN") ||
    normalizedKey.includes("REPAIR") ||
    normalizedKey.includes("MOTHERBOARD") ||
    normalizedKey.includes("KEY BOARD") ||
    normalizedKey.includes("KEYBOARD") ||
    normalizedKey.includes("CHARGING ISSUE") ||
    normalizedKey.includes("HEATING") ||
    normalizedKey.includes("CAMERA ISSUE") ||
    normalizedKey.includes("SERVICE")
  ) {
    const status =
      normalizedKey.includes("AT ZEN") || normalizedKey.includes("TRANSFER TO ZEN")
        ? "AT_REPAIR"
        : normalizedKey.includes("SHIP")
          ? "AT_REPAIR"
          : "REPAIR_PENDING";

    return {
      status,
      statusNote: rawStatus.trim(),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (normalizedKey.includes("SALE") || normalizedKey.includes("SOLD")) {
    const status =
      sheetKind === "ZEN" && normalizedKey.includes("AT ZEN")
        ? "AT_REPAIR"
        : "SOLD";
    return {
      status,
      statusNote: rawStatus.trim(),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey.includes("HOLD") ||
    normalizedKey.includes("TEMPORARY") ||
    normalizedKey.includes("DISCUSS FOR PICK UP") ||
    normalizedKey.includes("DO NOT TRANSFER") ||
    normalizedKey.includes("SHE LEFT") ||
    normalizedKey.includes("REPLACEMENT LAPTOP")
  ) {
    return {
      status: "HOLD",
      statusNote: rawStatus.trim(),
      isMapped: true,
      normalizedKey,
      requiresManualReview: false,
      reviewReasons: []
    };
  }

  if (
    normalizedKey === "HOME" ||
    normalizedKey === "PJ" ||
    normalizedKey === "BARODA" ||
    normalizedKey === "KIRAN" ||
    normalizedKey === "?"
  ) {
    return {
      status: "HOLD",
      statusNote: rawStatus.trim(),
      isMapped: true,
      normalizedKey,
      requiresManualReview: true,
      reviewReasons: [`Status '${rawStatus.trim()}' needs manual review`]
    };
  }

  const fallbackStatus = buildDefaultStatus(employeeId, employeeName);

  return {
    status: fallbackStatus,
    statusNote: rawStatus.trim(),
    isMapped: false,
    normalizedKey,
    requiresManualReview: true,
    reviewReasons: [`Unknown status '${rawStatus.trim()}'`]
  };
}

export const statusMap = EXACT_STATUS_MAP;
