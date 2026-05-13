/*
  Warnings:

  - You are about to drop the `assignments` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `audit_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `disposition_records` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `documents` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `email_log` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `invoices` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `repair_jobs` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `return_records` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `updated_at` to the `import_runs` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "AccessoryType" AS ENUM ('BAG', 'CHARGER', 'MOUSE', 'SSD', 'MONITOR', 'HEADSET', 'KEYPAD', 'DOCK', 'WEBCAM', 'OTHER');

-- CreateEnum
CREATE TYPE "AccessoryStatus" AS ENUM ('AVAILABLE', 'ISSUED', 'RETURNED', 'MISSING', 'DAMAGED');

-- CreateEnum
CREATE TYPE "ApprovalRequestType" AS ENUM ('CLEARANCE', 'ASSIGNMENT', 'REPAIR', 'DISPOSITION', 'ACCESSORY_EXCEPTION', 'OTHER');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'READ', 'FAILED', 'DISMISSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'REQUEST_APPROVAL';
ALTER TYPE "AuditAction" ADD VALUE 'APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'NOTIFY';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditEntityType" ADD VALUE 'ASSET_ACCESSORY';
ALTER TYPE "AuditEntityType" ADD VALUE 'ASSET_SPECIFICATION';
ALTER TYPE "AuditEntityType" ADD VALUE 'ROLE';
ALTER TYPE "AuditEntityType" ADD VALUE 'USER';
ALTER TYPE "AuditEntityType" ADD VALUE 'APPROVAL_REQUEST';
ALTER TYPE "AuditEntityType" ADD VALUE 'NOTIFICATION';

-- AlterEnum
ALTER TYPE "DocumentEntityType" ADD VALUE 'APPROVAL_REQUEST';

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_department_id_fkey";

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_employee_id_fkey";

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_location_id_fkey";

-- DropForeignKey
ALTER TABLE "disposition_records" DROP CONSTRAINT "disposition_records_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "disposition_records" DROP CONSTRAINT "disposition_records_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_disposition_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_employee_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_invoice_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_repair_id_fkey";

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_return_record_id_fkey";

-- DropForeignKey
ALTER TABLE "invoices" DROP CONSTRAINT "invoices_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "repair_jobs" DROP CONSTRAINT "repair_jobs_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "repair_jobs" DROP CONSTRAINT "repair_jobs_location_id_fkey";

-- DropForeignKey
ALTER TABLE "repair_jobs" DROP CONSTRAINT "repair_jobs_vendor_id_fkey";

-- DropForeignKey
ALTER TABLE "return_records" DROP CONSTRAINT "return_records_asset_id_fkey";

-- DropForeignKey
ALTER TABLE "return_records" DROP CONSTRAINT "return_records_assignment_id_fkey";

-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "employees" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "import_runs" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL;

-- AlterTable
ALTER TABLE "locations" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "assignments";

-- DropTable
DROP TABLE "audit_log";

-- DropTable
DROP TABLE "disposition_records";

-- DropTable
DROP TABLE "documents";

-- DropTable
DROP TABLE "email_log";

-- DropTable
DROP TABLE "invoices";

-- DropTable
DROP TABLE "repair_jobs";

-- DropTable
DROP TABLE "return_records";

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "employee_id" UUID,
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(200) NOT NULL,
    "password_hash" TEXT,
    "auth_provider" VARCHAR(50) NOT NULL DEFAULT 'LOCAL',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_specifications" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "cpu" VARCHAR(200),
    "ram" VARCHAR(50),
    "hdd" VARCHAR(50),
    "purchase_year" VARCHAR(20),
    "warranty" VARCHAR(100),
    "monitor_screen" VARCHAR(100),
    "monitor_no" VARCHAR(100),
    "operating_system" VARCHAR(100),
    "specification_meta" JSONB,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_specifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_accessories" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "type" "AccessoryType" NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "serial_number" VARCHAR(100),
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" "AccessoryStatus" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_accessories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_assignments" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "employee_id" UUID,
    "department_id" UUID,
    "location_id" UUID,
    "issue_date" DATE,
    "return_date" DATE,
    "station" VARCHAR(100),
    "from_source" TEXT,
    "accessories_snapshot" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "return_condition" "ReturnCondition",
    "return_notes" TEXT,
    "acknowledged_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_repairs" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "vendor_id" UUID,
    "location_id" UUID,
    "issue_desc" TEXT NOT NULL,
    "parts_expected" JSONB,
    "parts_used" TEXT,
    "tracking_number" VARCHAR(100),
    "sent_date" DATE,
    "received_date" DATE,
    "status" "RepairStatus" NOT NULL DEFAULT 'OPEN',
    "estimated_cost" DECIMAL(12,2),
    "repair_cost" DECIMAL(12,2),
    "notes" TEXT,
    "created_by" VARCHAR(200),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_repairs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_returns" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "location_id" UUID,
    "return_date" DATE,
    "condition" "ReturnCondition" NOT NULL,
    "received_by" VARCHAR(200),
    "notes" TEXT,
    "missing_accessories" JSONB DEFAULT '[]',
    "next_status" "AssetStatus" NOT NULL,
    "created_by" VARCHAR(200),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_sales" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "vendor_id" UUID,
    "type" "DispositionType" NOT NULL,
    "effective_date" DATE,
    "buyer_name" VARCHAR(200),
    "amount" DECIMAL(12,2),
    "recovery_amount" DECIMAL(12,2),
    "invoice_number" VARCHAR(100),
    "certificate_number" VARCHAR(100),
    "reason" TEXT,
    "notes" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_invoices" (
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
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_documents" (
    "id" UUID NOT NULL,
    "asset_id" UUID,
    "assignment_id" UUID,
    "employee_id" UUID,
    "repair_id" UUID,
    "return_record_id" UUID,
    "disposition_id" UUID,
    "invoice_id" UUID,
    "approval_request_id" UUID,
    "entity_type" "DocumentEntityType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100),
    "storage_path" VARCHAR(500) NOT NULL,
    "metadata" JSONB,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asset_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_requests" (
    "id" UUID NOT NULL,
    "asset_id" UUID,
    "assignment_id" UUID,
    "requested_by_user_id" UUID,
    "resolved_by_user_id" UUID,
    "type" "ApprovalRequestType" NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "requested_status" "AssetStatus",
    "reason" TEXT,
    "decision_note" TEXT,
    "context" JSONB,
    "resolved_at" TIMESTAMPTZ(6),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "email_log_id" UUID,
    "entity_type" "AuditEntityType",
    "entity_id" UUID,
    "channel" "NotificationChannel" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "message" TEXT NOT NULL,
    "payload" JSONB,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "read_at" TIMESTAMPTZ(6),
    "sent_at" TIMESTAMPTZ(6),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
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
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "entity_type" "AuditEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "changed_by" VARCHAR(200),
    "old_value" JSONB,
    "new_value" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE INDEX "idx_roles_is_deleted" ON "roles"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "users_employee_id_key" ON "users"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "idx_users_is_deleted" ON "users"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "asset_specifications_asset_id_key" ON "asset_specifications"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_specifications_is_deleted" ON "asset_specifications"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_asset_accessories_asset" ON "asset_accessories"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_accessories_asset_type" ON "asset_accessories"("asset_id", "type");

-- CreateIndex
CREATE INDEX "idx_asset_accessories_is_deleted" ON "asset_accessories"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_asset" ON "asset_assignments"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_employee" ON "asset_assignments"("employee_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_department" ON "asset_assignments"("department_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_location" ON "asset_assignments"("location_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_asset_active" ON "asset_assignments"("asset_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_is_deleted" ON "asset_assignments"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "uq_asset_assignments_active" ON "asset_assignments"("asset_id") WHERE "is_active" = true AND "is_deleted" = false;

-- CreateIndex
CREATE INDEX "idx_asset_repairs_asset" ON "asset_repairs"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_repairs_vendor" ON "asset_repairs"("vendor_id");

-- CreateIndex
CREATE INDEX "idx_asset_repairs_status" ON "asset_repairs"("status");

-- CreateIndex
CREATE INDEX "idx_asset_repairs_asset_status" ON "asset_repairs"("asset_id", "status");

-- CreateIndex
CREATE INDEX "idx_asset_repairs_is_deleted" ON "asset_repairs"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "asset_returns_assignment_id_key" ON "asset_returns"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_asset_returns_asset" ON "asset_returns"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_returns_location" ON "asset_returns"("location_id");

-- CreateIndex
CREATE INDEX "idx_asset_returns_is_deleted" ON "asset_returns"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_asset_sales_asset" ON "asset_sales"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_sales_type" ON "asset_sales"("type");

-- CreateIndex
CREATE INDEX "idx_asset_sales_asset_type" ON "asset_sales"("asset_id", "type");

-- CreateIndex
CREATE INDEX "idx_asset_sales_is_deleted" ON "asset_sales"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "asset_invoices_asset_id_key" ON "asset_invoices"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_invoices_is_deleted" ON "asset_invoices"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_asset_documents_asset" ON "asset_documents"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_assignment" ON "asset_documents"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_employee" ON "asset_documents"("employee_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_repair" ON "asset_documents"("repair_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_return" ON "asset_documents"("return_record_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_disposition" ON "asset_documents"("disposition_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_invoice" ON "asset_documents"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_approval_request" ON "asset_documents"("approval_request_id");

-- CreateIndex
CREATE INDEX "idx_asset_documents_entity_type" ON "asset_documents"("entity_type");

-- CreateIndex
CREATE INDEX "idx_asset_documents_is_deleted" ON "asset_documents"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_approval_requests_asset" ON "approval_requests"("asset_id");

-- CreateIndex
CREATE INDEX "idx_approval_requests_assignment" ON "approval_requests"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_approval_requests_requested_by" ON "approval_requests"("requested_by_user_id");

-- CreateIndex
CREATE INDEX "idx_approval_requests_resolved_by" ON "approval_requests"("resolved_by_user_id");

-- CreateIndex
CREATE INDEX "idx_approval_requests_status" ON "approval_requests"("status");

-- CreateIndex
CREATE INDEX "idx_approval_requests_is_deleted" ON "approval_requests"("is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_email_log_id_key" ON "notifications"("email_log_id");

-- CreateIndex
CREATE INDEX "idx_notifications_user_status" ON "notifications"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_notifications_entity" ON "notifications"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_notifications_is_deleted" ON "notifications"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_email_logs_user" ON "email_logs"("user_id");

-- CreateIndex
CREATE INDEX "idx_email_logs_status" ON "email_logs"("status");

-- CreateIndex
CREATE INDEX "idx_email_logs_entity" ON "email_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_email_logs_is_deleted" ON "email_logs"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_audit_logs_entity" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_created" ON "audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_assets_client_status" ON "assets"("client_id", "status");

-- CreateIndex
CREATE INDEX "idx_assets_is_deleted" ON "assets"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_clients_is_deleted" ON "clients"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_departments_is_deleted" ON "departments"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_employees_is_deleted" ON "employees"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_import_runs_status" ON "import_runs"("status");

-- CreateIndex
CREATE INDEX "idx_import_runs_is_deleted" ON "import_runs"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_locations_is_deleted" ON "locations"("is_deleted");

-- CreateIndex
CREATE INDEX "idx_vendors_is_deleted" ON "vendors"("is_deleted");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_specifications" ADD CONSTRAINT "asset_specifications_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_accessories" ADD CONSTRAINT "asset_accessories_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignments" ADD CONSTRAINT "asset_assignments_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignments" ADD CONSTRAINT "asset_assignments_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignments" ADD CONSTRAINT "asset_assignments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignments" ADD CONSTRAINT "asset_assignments_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_repairs" ADD CONSTRAINT "asset_repairs_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_repairs" ADD CONSTRAINT "asset_repairs_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_repairs" ADD CONSTRAINT "asset_repairs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_returns" ADD CONSTRAINT "asset_returns_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_returns" ADD CONSTRAINT "asset_returns_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "asset_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_returns" ADD CONSTRAINT "asset_returns_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_sales" ADD CONSTRAINT "asset_sales_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_sales" ADD CONSTRAINT "asset_sales_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_invoices" ADD CONSTRAINT "asset_invoices_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "asset_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_repair_id_fkey" FOREIGN KEY ("repair_id") REFERENCES "asset_repairs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_return_record_id_fkey" FOREIGN KEY ("return_record_id") REFERENCES "asset_returns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_disposition_id_fkey" FOREIGN KEY ("disposition_id") REFERENCES "asset_sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "asset_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_approval_request_id_fkey" FOREIGN KEY ("approval_request_id") REFERENCES "approval_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "asset_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_resolved_by_user_id_fkey" FOREIGN KEY ("resolved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_email_log_id_fkey" FOREIGN KEY ("email_log_id") REFERENCES "email_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
