import { db } from "@/lib/db";
export async function listImportRuns() {
  return db.importRun.findMany({
    select: {
      id: true,
      filename: true,
      rowsParsed: true,
      rowsInserted: true,
      rowsUpdated: true,
      rowsSkipped: true,
      status: true,
      createdAt: true,
      completedAt: true
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 10
  });
}
