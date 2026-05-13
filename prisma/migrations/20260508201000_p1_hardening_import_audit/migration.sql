ALTER TABLE "import_runs"
ADD COLUMN "workbook_hash" CHAR(64);

CREATE INDEX "idx_import_runs_workbook_hash"
ON "import_runs"("workbook_hash");

ALTER TABLE "audit_logs"
DROP COLUMN "updated_at";
