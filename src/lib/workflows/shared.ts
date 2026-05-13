import type { AssetStatus, Prisma } from "@prisma/client";

import { WorkflowError } from "@/lib/errors";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseDateInput(value?: string | null) {
  if (!value) {
    return undefined;
  }

  if (DATE_ONLY_PATTERN.test(value)) {
    // Use UTC noon for date-only values so the calendar day stays stable when
    // the value is later rendered across time zones, including IST.
    return new Date(`${value}T12:00:00.000Z`);
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function ensureAllowedStatus(
  currentStatus: AssetStatus,
  allowedStatuses: AssetStatus[],
  attemptedAction: string
) {
  if (!allowedStatuses.includes(currentStatus)) {
    throw new WorkflowError(
      "INVALID_STATUS_TRANSITION",
      `Cannot ${attemptedAction.toLowerCase()} when asset is ${currentStatus}`,
      {
        currentStatus,
        attemptedAction
      }
    );
  }
}

export function isActiveAssignmentStatus(status: AssetStatus) {
  return status === "ACTIVE" || status === "CLIENT_ASSIGNED";
}

export type TransactionClient = Prisma.TransactionClient;
