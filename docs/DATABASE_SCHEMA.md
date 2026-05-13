# DATABASE SCHEMA - Enterprise Laptop / IT Asset Management Tool

**Version:** 1.2  
**Date:** 2026-05-07  
**Database:** PostgreSQL 15  
**ORM:** Prisma

---

## 1. Canonical Enums

### `AssetStatus`

| Status | Meaning |
|---|---|
| `ACTIVE` | In use by an employee |
| `READY_DISPATCH` | Available and ready to assign |
| `PENDING_CLEARANCE` | Available but needs admin or IT approval |
| `IN_TRANSIT` | Being shipped |
| `AT_REPAIR` | At repair partner |
| `REPAIR_PENDING` | Needs repair, not yet sent |
| `HOLD` | Blocked pending action |
| `SOLD` | Sold to buyer |
| `LOST` | Reported lost |
| `DECOMMISSIONED` | Retired or end of life |
| `CLIENT_ASSIGNED` | Directly allocated to a client org |

### Supporting enums

| Enum | Values |
|---|---|
| `AssetCategory` | `STANDARD`, `OLD`, `INVENTORY`, `ALTER_DOMAS`, `REFURB` |
| `ClientType` | `INTERNAL`, `CLIENT`, `PARTNER` |
| `VendorType` | `REPAIR_PARTNER`, `SUPPLIER`, `BUYER`, `OTHER` |
| `RepairStatus` | `OPEN`, `IN_PROGRESS`, `COMPLETED`, `CANNOT_REPAIR` |
| `ReturnCondition` | `GOOD`, `DAMAGED`, `INCOMPLETE` |
| `DispositionType` | `SALE`, `SCRAP` |
| `AccessoryType` | `BAG`, `CHARGER`, `MOUSE`, `SSD`, `MONITOR`, `HEADSET`, `KEYPAD`, `DOCK`, `WEBCAM`, `OTHER` |
| `AccessoryStatus` | `AVAILABLE`, `ISSUED`, `RETURNED`, `MISSING`, `DAMAGED` |
| `ApprovalRequestType` | `CLEARANCE`, `ASSIGNMENT`, `REPAIR`, `DISPOSITION`, `ACCESSORY_EXCEPTION`, `OTHER` |
| `ApprovalStatus` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `NotificationChannel` | `IN_APP`, `EMAIL` |
| `NotificationStatus` | `PENDING`, `SENT`, `READ`, `FAILED`, `DISMISSED` |
| `EmailStatus` | `QUEUED`, `SENT`, `FAILED`, `SKIPPED` |
| `ImportRunStatus` | `PENDING`, `RUNNING`, `COMPLETE`, `FAILED` |

---

## 2. Authentication and Access Tables

### `roles`

Catalog of system roles such as IT Admin, Coordinator, Client Manager, Finance, and Repair Partner.

Key columns:
- `id UUID PK`
- `code VARCHAR(50) UNIQUE`
- `name VARCHAR(100)`
- `description TEXT NULL`
- `is_system BOOLEAN`
- `is_active BOOLEAN`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `users`

Application login identity table. Can optionally link to an employee profile.

Key columns:
- `id UUID PK`
- `role_id UUID FK -> roles.id`
- `employee_id UUID UNIQUE NULL FK -> employees.id`
- `name VARCHAR(200)`
- `email VARCHAR(200) UNIQUE`
- `password_hash TEXT NULL`
- `auth_provider VARCHAR(50)`
- `is_active BOOLEAN`
- `last_login_at TIMESTAMPTZ NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

---

## 3. Core Reference Tables

### `clients`

Logical fleet partitioning used for client-specific filters and imports.

### `departments`

Normalized department catalog imported from Excel and reused by assignments.

### `locations`

Normalized city / region / country catalog reused by employees, assignments, returns, and repairs.

### `vendors`

Structured directory for repair partners, suppliers, buyers, and other external entities.

### `employees`

Canonical employee directory linked to client, department, and location.

Key employee columns:
- `employee_id VARCHAR(50) UNIQUE NULL`
- `client_id UUID NULL FK -> clients.id`
- `department_id UUID NULL FK -> departments.id`
- `location_id UUID NULL FK -> locations.id`
- `email VARCHAR(200) NULL`
- `is_active BOOLEAN`
- `is_deleted BOOLEAN`

All reference tables include:
- `is_active BOOLEAN`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

---

## 4. Asset Domain Tables

### `assets`

Primary asset registry and lifecycle anchor.

Key columns:
- `id UUID PK`
- `lap_no VARCHAR(20) UNIQUE`
- `asset_category AssetCategory`
- `laptop_id VARCHAR(100) UNIQUE NULL`
- `client_id UUID NULL FK -> clients.id`
- `brand VARCHAR(100) NULL`
- `model VARCHAR(100) NULL`
- `cpu VARCHAR(200) NULL`
- `ram VARCHAR(20) NULL`
- `hdd VARCHAR(20) NULL`
- `purchase_year VARCHAR(20) NULL`
- `warranty VARCHAR(100) NULL`
- `status AssetStatus`
- `status_note TEXT NULL`
- `from_source TEXT NULL`
- `source_chain JSONB NULL`
- `accessories JSONB NULL`
- `monitor_screen VARCHAR(100) NULL`
- `monitor_no VARCHAR(100) NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_specifications`

One-to-one normalized technical specification snapshot for an asset. This coexists with legacy compatibility fields on `assets`.

Key columns:
- `id UUID PK`
- `asset_id UUID UNIQUE FK -> assets.id`
- `cpu VARCHAR(200) NULL`
- `ram VARCHAR(50) NULL`
- `hdd VARCHAR(50) NULL`
- `purchase_year VARCHAR(20) NULL`
- `warranty VARCHAR(100) NULL`
- `monitor_screen VARCHAR(100) NULL`
- `monitor_no VARCHAR(100) NULL`
- `operating_system VARCHAR(100) NULL`
- `specification_meta JSONB NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_accessories`

Normalized accessory rows for per-item or per-type tracking. The legacy `assets.accessories` JSON field remains for import compatibility.

Key columns:
- `id UUID PK`
- `asset_id UUID FK -> assets.id`
- `type AccessoryType`
- `label VARCHAR(100)`
- `serial_number VARCHAR(100) NULL`
- `quantity INTEGER`
- `status AccessoryStatus`
- `notes TEXT NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_assignments`

Full assignment history. One asset can have many assignments, but only one active non-deleted assignment at a time.

Key columns:
- `id UUID PK`
- `asset_id UUID FK -> assets.id`
- `employee_id UUID NULL FK -> employees.id`
- `department_id UUID NULL FK -> departments.id`
- `location_id UUID NULL FK -> locations.id`
- `issue_date DATE NULL`
- `return_date DATE NULL`
- `station VARCHAR(100) NULL`
- `from_source TEXT NULL`
- `accessories_snapshot JSONB NULL`
- `is_active BOOLEAN`
- `is_deleted BOOLEAN`
- `return_condition ReturnCondition NULL`
- `return_notes TEXT NULL`
- `acknowledged_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

Critical constraint:

```sql
CREATE UNIQUE INDEX uq_asset_active_assignment
  ON asset_assignments(asset_id)
  WHERE is_active = TRUE AND is_deleted = FALSE;
```

### `asset_returns`

Structured return records linked one-to-one with assignments.

Key columns:
- `id UUID PK`
- `asset_id UUID FK -> assets.id`
- `assignment_id UUID UNIQUE FK -> asset_assignments.id`
- `location_id UUID NULL FK -> locations.id`
- `return_date DATE NULL`
- `condition ReturnCondition`
- `received_by VARCHAR(200) NULL`
- `notes TEXT NULL`
- `missing_accessories JSONB NULL`
- `next_status AssetStatus`
- `created_by VARCHAR(200) NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_repairs`

Repair tracking table for partner dispatch and completion.

Key columns:
- `id UUID PK`
- `asset_id UUID FK -> assets.id`
- `vendor_id UUID NULL FK -> vendors.id`
- `location_id UUID NULL FK -> locations.id`
- `issue_desc TEXT`
- `parts_expected JSONB NULL`
- `parts_used TEXT NULL`
- `tracking_number VARCHAR(100) NULL`
- `sent_date DATE NULL`
- `received_date DATE NULL`
- `status RepairStatus`
- `estimated_cost NUMERIC(12,2) NULL`
- `repair_cost NUMERIC(12,2) NULL`
- `notes TEXT NULL`
- `created_by VARCHAR(200) NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_sales`

Normalized disposition table used for both sale and scrap workflows.

Key columns:
- `id UUID PK`
- `asset_id UUID FK -> assets.id`
- `vendor_id UUID NULL FK -> vendors.id`
- `type DispositionType`
- `effective_date DATE NULL`
- `buyer_name VARCHAR(200) NULL`
- `amount NUMERIC(12,2) NULL`
- `recovery_amount NUMERIC(12,2) NULL`
- `invoice_number VARCHAR(100) NULL`
- `certificate_number VARCHAR(100) NULL`
- `reason TEXT NULL`
- `notes TEXT NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_invoices`

One-to-one finance snapshot per asset.

Key columns:
- `id UUID PK`
- `asset_id UUID UNIQUE FK -> assets.id`
- `invoice_ref VARCHAR(100) NULL`
- `basic_amount NUMERIC(12,2) NULL`
- `other_amount NUMERIC(12,2) NULL`
- `total_amount NUMERIC(12,2) NULL`
- `gst_amount NUMERIC(12,2) NULL`
- `bill_amount NUMERIC(12,2) NULL`
- `paid_amount NUMERIC(12,2) NULL`
- `payment_date DATE NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

### `asset_documents`

Generic attachment metadata table for assets and lifecycle records.

Key columns:
- `id UUID PK`
- `asset_id UUID NULL`
- `assignment_id UUID NULL`
- `employee_id UUID NULL`
- `repair_id UUID NULL`
- `return_record_id UUID NULL`
- `disposition_id UUID NULL`
- `invoice_id UUID NULL`
- `approval_request_id UUID NULL`
- `entity_type DocumentEntityType`
- `title VARCHAR(200)`
- `file_name VARCHAR(255)`
- `mime_type VARCHAR(100) NULL`
- `storage_path VARCHAR(500)`
- `metadata JSONB NULL`
- `is_deleted BOOLEAN`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`

---

## 5. Operations, Audit, and Automation Tables

### `audit_logs`

Immutable append-only state-change stream.

Key columns:
- `id UUID PK`
- `entity_type AuditEntityType`
- `entity_id UUID`
- `action AuditAction`
- `changed_by VARCHAR(200) NULL`
- `old_value JSONB NULL`
- `new_value JSONB NULL`
- `notes TEXT NULL`
- `created_at TIMESTAMPTZ`

### `approval_requests`

Approval records used for PENDING_CLEARANCE and future gated actions.

Key columns:
- `asset_id UUID NULL FK -> assets.id`
- `assignment_id UUID NULL FK -> asset_assignments.id`
- `requested_by_user_id UUID NULL FK -> users.id`
- `resolved_by_user_id UUID NULL FK -> users.id`
- `type ApprovalRequestType`
- `status ApprovalStatus`
- `requested_status AssetStatus NULL`
- `reason TEXT NULL`
- `decision_note TEXT NULL`
- `context JSONB NULL`
- `resolved_at TIMESTAMPTZ NULL`

### `notifications`

In-app or email-linked notification records.

Key columns:
- `user_id UUID NULL FK -> users.id`
- `email_log_id UUID UNIQUE NULL FK -> email_logs.id`
- `entity_type AuditEntityType NULL`
- `entity_id UUID NULL`
- `channel NotificationChannel`
- `title VARCHAR(200)`
- `message TEXT`
- `payload JSONB NULL`
- `status NotificationStatus`
- `read_at TIMESTAMPTZ NULL`
- `sent_at TIMESTAMPTZ NULL`

### `email_logs`

Phase 2 outbox table. Email sending is still queue-only in Phase 1.

Key columns:
- `user_id UUID NULL FK -> users.id`
- `entity_type VARCHAR(50)`
- `entity_id UUID NULL`
- `template VARCHAR(150)`
- `recipient VARCHAR(200)`
- `cc JSONB NULL`
- `payload JSONB NULL`
- `status EmailStatus`
- `retry_count INTEGER`
- `error_message TEXT NULL`
- `sent_at TIMESTAMPTZ NULL`

### `import_runs`

Workbook import execution log retained from the existing import pipeline.

Key columns:
- `id UUID PK`
- `filename VARCHAR(500) NULL`
- `workbook_hash CHAR(64) NULL`
- `sheets_found JSONB NULL`
- `rows_parsed INTEGER`
- `rows_inserted INTEGER`
- `rows_updated INTEGER`
- `rows_skipped INTEGER`
- `warnings JSONB NULL`
- `errors JSONB NULL`
- `status ImportRunStatus`
- `created_at TIMESTAMPTZ`
- `updated_at TIMESTAMPTZ`
- `completed_at TIMESTAMPTZ NULL`
- `is_deleted BOOLEAN`

---

## 6. Key Indexes

```sql
CREATE INDEX idx_assets_status                 ON assets(status);
CREATE INDEX idx_assets_client_status          ON assets(client_id, status);
CREATE INDEX idx_assets_laptop_id              ON assets(laptop_id);
CREATE INDEX idx_assets_lap_no                 ON assets(lap_no);

CREATE UNIQUE INDEX uq_asset_active_assignment
  ON asset_assignments(asset_id)
  WHERE is_active = TRUE AND is_deleted = FALSE;

CREATE INDEX idx_asset_repairs_asset_status    ON asset_repairs(asset_id, status);
CREATE INDEX idx_asset_sales_asset_type        ON asset_sales(asset_id, type);
CREATE INDEX idx_import_runs_workbook_hash     ON import_runs(workbook_hash);
CREATE INDEX idx_notifications_user_status     ON notifications(user_id, status);
CREATE INDEX idx_email_logs_entity             ON email_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_entity             ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created            ON audit_logs(created_at DESC);
```

---

## 7. Soft Delete and Timestamp Rules

- All mutable business tables include `created_at` and `updated_at`.
- All mutable business tables include `is_deleted`.
- `audit_logs` is append-only and should not be soft deleted.
- Assets, employees, assignments, and audit logs must never be hard deleted in application code.

---

## 8. Seed Data

Initial seed data now includes:
- `roles`
- `clients`
- `departments`
- `locations`
- `vendors` (including `ZEN`)
- one bootstrap `users` record: `admin@itam.local`

---

## 9. Asset Category from `lap_no`

| Prefix | Category |
|---|---|
| `L/` | `STANDARD` |
| `O/` | `OLD` |
| `I/` | `INVENTORY` |
| `AD/` | `ALTER_DOMAS` |
| `R/` | `REFURB` |
