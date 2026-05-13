import { db } from "@/lib/db";

export async function listEmailLogs() {
  return db.emailLog.findMany({
    orderBy: { createdAt: "desc" }
  });
}
