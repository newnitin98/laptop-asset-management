import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { buildAuditLogEntry } from "@/lib/audit";
import { documentCreateSchema } from "@/lib/validators/document";

export async function listDocuments() {
  return db.document.findMany({
    orderBy: { createdAt: "desc" }
  });
}

export async function createDocument(input: unknown, changedBy?: string | null) {
  const data = documentCreateSchema.parse(input);
  const payload: Prisma.DocumentUncheckedCreateInput = {
    ...data,
    metadata: data.metadata as Prisma.InputJsonValue | undefined
  };

  return db.$transaction(async (tx) => {
    const document = await tx.document.create({ data: payload });
    await tx.auditLog.create({
      data: buildAuditLogEntry("DOCUMENT", document.id, "CREATE", {
        changedBy,
        newValue: document
      })
    });
    return document;
  });
}
