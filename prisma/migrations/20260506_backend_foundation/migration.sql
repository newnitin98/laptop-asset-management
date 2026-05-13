-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AssetStatus" AS ENUM ('ACTIVE', 'READY_DISPATCH', 'PENDING_CLEARANCE', 'IN_TRANSIT', 'AT_REPAIR', 'REPAIR_PENDING', 'HOLD', 'SOLD', 'LOST', 'DECOMMISSIONED', 'CLIENT_ASSIGNED');

-- CreateEnum
CREATE TYPE "AssetCategory" AS ENUM ('STANDARD', 'OLD', 'INVENTORY', 'ALTER_DOMAS', 'REFURB');

-- CreateEnum
CREATE TYPE "ClientType" AS ENUM ('INTERNAL', 'CLIENT', 'PARTNER');

-- CreateEnum
CREATE TYPE "VendorType" AS ENUM ('REPAIR_PARTNER', 'SUPPLIER', 'BUYER', 'OTHER');

-- CreateEnum
CREATE TYPE "RepairStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANNOT_REPAIR');

-- CreateEnum
CREATE TYPE "ReturnCondition" AS ENUM ('GOOD', 'DAMAGED', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "DispositionType" AS ENUM ('SALE', 'SCRAP');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('QUEUED', 'SENT', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "ImportRunStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETE', 'FAILED');

-- CreateEnum
CREATE TYPE "DocumentEntityType" AS ENUM ('ASSET', 'ASSIGNMENT', 'REPAIR', 'RETURN_RECORD', 'DISPOSITION', 'INVOICE', 'IMPORT_RUN', 'EMPLOYEE', 'VENDOR');

-- CreateEnum
CREATE TYPE "AuditEntityType" AS ENUM ('ASSET', 'EMPLOYEE', 'DEPARTMENT', 'LOCATION', 'VENDOR', 'ASSIGNMENT', 'REPAIR', 'RETURN_RECORD', 'DISPOSITION', 'INVOICE', 'DOCUMENT', 'IMPORT_RUN', 'EMAIL_LOG', 'CLIENT');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'UPSERT', 'ASSIGN', 'RETURN', 'REPAIR', 'REPAIR_COMPLETE', 'SELL', 'SCRAP', 'IMPORT', 'ARCHIVE');

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "ClientType" NOT NULL DEFAULT 'CLIENT',
    "contact_email" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "region" VARCHAR(100),
    "country" VARCHAR(100),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendors" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "VendorType" NOT NULL DEFAULT 'OTHER',
    "contact_email" VARCHAR(200),
    "contact_phone" VARCHAR(50),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "employee_id" VARCHAR(50),
    "name" VARCHAR(200) NOT NULL,
    "client_id" UUID,
    "department_id" UUID,
    "location_id" UUID,
    "email" VARCHAR(200),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assets" (
    "id" UUID NOT NULL,
    "lap_no" VARCHAR(20) NOT NULL,
    "asset_category" "AssetCategory" NOT NULL,
    "laptop_id" VARCHAR(100),
    "client_id" UUID,
    "brand" VARCHAR(100),
    "model" VARCHAR(100),
    "cpu" VARCHAR(200),
    "ram" VARCHAR(20),
    "hdd" VARCHAR(20),
    "purchase_year" VARCHAR(20),
    "warranty" VARCHAR(100),
    "status" "AssetStatus" NOT NULL DEFAULT 'READY_DISPATCH',
    "status_note" TEXT,
    "from_source" TEXT,
    "source_chain" JSONB,
    "accessories" JSONB DEFAULT '[]',
    "monitor_screen" VARCHAR(100),
    "monitor_no" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "employee_id" UUID,
    "department_id" UUID,
    "location_id" UUID,
    "issue_date" DATE,
    "return_date" DATE,
    "station" VARCHAR(100),
    "from_source" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "return_condition" "ReturnCondition",
    "return_notes" TEXT,
    "acknowledged_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair_jobs" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "vendor_id" UUID,
    "location_id" UUID,
    "issue_desc" TEXT NOT NULL,
    "parts_used" TEXT,
    "sent_date" DATE,
    "received_date" DATE,
    "status" "RepairStatus" NOT NULL DEFAULT 'OPEN',
    "repair_cost" DECIMAL(12,2),
    "notes" TEXT,
    "created_by" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "repair_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_records" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "return_date" DATE,
    "condition" "ReturnCondition" NOT NULL,
    "notes" TEXT,
    "missing_accessories" JSONB DEFAULT '[]',
    "next_status" "AssetStatus" NOT NULL,
    "created_by" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "return_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disposition_records" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "vendor_id" UUID,
    "type" "DispositionType" NOT NULL,
    "effective_date" DATE,
    "buyer_name" VARCHAR(200),
    "amount" DECIMAL(12,2),
    "reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disposition_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "invoice_ref" VARCHAR(100),
    "basic_amount" DECIMAL(12,2),
    "other_amount" DECIMAL(12,2),
    "total_amount" DECIMAL(12,2),
    "gst_amount" DECIMAL(12,2),
    "bill_amount" DECIMAL(12,2),
    "paid_amount" DECIMAL(12,2),
    "payment_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "asset_id" UUID,
    "employee_id" UUID,
    "repair_id" UUID,
    "return_record_id" UUID,
    "disposition_id" UUID,
    "invoice_id" UUID,
    "entity_type" "DocumentEntityType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100),
    "storage_path" VARCHAR(500) NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_log" (
    "id" UUID NOT NULL,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" UUID,
    "template" VARCHAR(150) NOT NULL,
    "recipient" VARCHAR(200) NOT NULL,
    "cc" JSONB,
    "payload" JSONB,
    "status" "EmailStatus" NOT NULL DEFAULT 'QUEUED',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "email_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "entity_type" "AuditEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "changed_by" VARCHAR(200),
    "old_value" JSONB,
    "new_value" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_runs" (
    "id" UUID NOT NULL,
    "filename" VARCHAR(500),
    "sheets_found" JSONB,
    "rows_parsed" INTEGER NOT NULL DEFAULT 0,
    "rows_inserted" INTEGER NOT NULL DEFAULT 0,
    "rows_updated" INTEGER NOT NULL DEFAULT 0,
    "rows_skipped" INTEGER NOT NULL DEFAULT 0,
    "warnings" JSONB,
    "errors" JSONB,
    "status" "ImportRunStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "import_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clients_code_key" ON "clients"("code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "locations_code_key" ON "locations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_code_key" ON "vendors"("code");

-- CreateIndex
CREATE UNIQUE INDEX "employees_employee_id_key" ON "employees"("employee_id");

-- CreateIndex
CREATE INDEX "idx_employees_client" ON "employees"("client_id");

-- CreateIndex
CREATE INDEX "idx_employees_department" ON "employees"("department_id");

-- CreateIndex
CREATE INDEX "idx_employees_location" ON "employees"("location_id");

-- CreateIndex
CREATE UNIQUE INDEX "assets_lap_no_key" ON "assets"("lap_no");

-- CreateIndex
CREATE UNIQUE INDEX "assets_laptop_id_key" ON "assets"("laptop_id");

-- CreateIndex
CREATE INDEX "idx_assets_client" ON "assets"("client_id");

-- CreateIndex
CREATE INDEX "idx_assets_status" ON "assets"("status");

-- CreateIndex
CREATE INDEX "idx_assets_laptop_id" ON "assets"("laptop_id");

-- CreateIndex
CREATE INDEX "idx_assets_lap_no" ON "assets"("lap_no");

-- CreateIndex
CREATE INDEX "idx_assignments_asset" ON "assignments"("asset_id");

-- CreateIndex
CREATE INDEX "idx_assignments_employee" ON "assignments"("employee_id");

-- CreateIndex
CREATE INDEX "idx_assignments_department" ON "assignments"("department_id");

-- CreateIndex
CREATE INDEX "idx_assignments_location" ON "assignments"("location_id");

-- CreateIndex
CREATE INDEX "idx_assignments_asset_active" ON "assignments"("asset_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "uq_active_assignment" ON "assignments"("asset_id") WHERE "is_active" = true;

-- CreateIndex
CREATE INDEX "idx_repair_asset" ON "repair_jobs"("asset_id");

-- CreateIndex
CREATE INDEX "idx_repair_vendor" ON "repair_jobs"("vendor_id");

-- CreateIndex
CREATE INDEX "idx_repair_status" ON "repair_jobs"("status");

-- CreateIndex
CREATE UNIQUE INDEX "return_records_assignment_id_key" ON "return_records"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_returns_asset" ON "return_records"("asset_id");

-- CreateIndex
CREATE INDEX "idx_dispositions_asset" ON "disposition_records"("asset_id");

-- CreateIndex
CREATE INDEX "idx_dispositions_type" ON "disposition_records"("type");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_asset_id_key" ON "invoices"("asset_id");

-- CreateIndex
CREATE INDEX "idx_documents_asset" ON "documents"("asset_id");

-- CreateIndex
CREATE INDEX "idx_documents_entity_type" ON "documents"("entity_type");

-- CreateIndex
CREATE INDEX "idx_email_logs_status" ON "email_log"("status");

-- CreateIndex
CREATE INDEX "idx_audit_entity" ON "audit_log"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_audit_created" ON "audit_log"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_records" ADD CONSTRAINT "return_records_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_records" ADD CONSTRAINT "return_records_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposition_records" ADD CONSTRAINT "disposition_records_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposition_records" ADD CONSTRAINT "disposition_records_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_repair_id_fkey" FOREIGN KEY ("repair_id") REFERENCES "repair_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_return_record_id_fkey" FOREIGN KEY ("return_record_id") REFERENCES "return_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_disposition_id_fkey" FOREIGN KEY ("disposition_id") REFERENCES "disposition_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

