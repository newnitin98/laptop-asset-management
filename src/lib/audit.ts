import type { AuditAction, AuditEntityType, Prisma } from "@prisma/client";

export function buildAuditLogEntry(
  entityType: AuditEntityType,
  entityId: string,
  action: AuditAction,
  payload: {
    changedBy?: string | null;
    oldValue?: Prisma.InputJsonValue;
    newValue?: Prisma.InputJsonValue;
    notes?: string | null;
  } = {}
) {
  return {
    entityType,
    entityId,
    action,
    changedBy: payload.changedBy ?? null,
    oldValue: payload.oldValue ?? undefined,
    newValue: payload.newValue ?? undefined,
    notes: payload.notes ?? null
  };
}
