# SYSTEM DESIGN — Enterprise Laptop / IT Asset Management Tool

**Version:** 1.1  
**Date:** 2026-05-06

---

## 1. Architecture Overview

```
Next.js 14 App Router
  ├─ API routes under src/app/api/
  ├─ Service layer under src/lib/services/
  ├─ Import pipeline under src/lib/import/
  ├─ Validation layer under src/lib/validators/
  └─ Prisma ORM -> PostgreSQL 15
```

Key design rules:
- Route handlers stay thin and return `{ data, error, meta }`.
- Validation is handled with `zod`.
- Database writes use Prisma transactions.
- Every state-changing write inserts `audit_log` in the same transaction.
- Excel parsing is done with `xlsx`.

---

## 2. Backend Modules

### 2.1 Asset Module

Responsibilities:
- Create / list / update assets
- Expose asset detail with history joins
- Keep source-chain, accessory, and status data normalized

Primary files:
- `src/app/api/assets/`
- `src/lib/services/assets.ts`

### 2.2 Employee Module

Responsibilities:
- Create / list employees
- Link employees to client, department, and location

Primary files:
- `src/app/api/employees/`
- `src/lib/services/employees.ts`

### 2.3 Reference Data Module

Responsibilities:
- Seed and maintain clients
- Maintain departments, locations, and vendors

Primary files:
- `src/app/api/clients/`
- `src/app/api/departments/`
- `src/app/api/locations/`
- `src/app/api/vendors/`
- `src/lib/services/references.ts`

### 2.4 Assignment / Return Module

Responsibilities:
- Create assignment history records
- Capture structured returns in `return_records`

Primary files:
- `src/app/api/assignments/`
- `src/app/api/returns/`
- `src/lib/services/assignments.ts`
- `src/lib/services/returns.ts`

### 2.5 Repair Module

Responsibilities:
- Create repair jobs
- Track repair vendor and repair location

Primary files:
- `src/app/api/repair-jobs/`
- `src/lib/services/repairs.ts`

### 2.6 Disposition Module

Responsibilities:
- Record sale and scrap events in one normalized table

Primary files:
- `src/app/api/dispositions/`
- `src/lib/services/dispositions.ts`

### 2.7 Finance Module

Responsibilities:
- Store invoice data one-to-one with assets

Primary files:
- `src/app/api/invoices/`
- `src/lib/services/invoices.ts`

### 2.8 Document Module

Responsibilities:
- Store attachment metadata for assets and lifecycle events

Primary files:
- `src/app/api/documents/`
- `src/lib/services/documents.ts`

### 2.9 Import Module

Responsibilities:
- Accept uploaded `.xlsx`
- Detect supported sheet types
- Normalize statuses
- Parse FROM chains and accessories
- Detect duplicates and missing key fields
- Persist `import_runs` summary and audit entry

Primary files:
- `src/app/api/import/`
- `src/lib/import/parser.ts`
- `src/lib/import/status-map.ts`
- `src/lib/import/from-field-parser.ts`
- `src/lib/import/accessories-parser.ts`
- `src/lib/services/import.ts`

---

## 3. API Endpoints Implemented in Foundation

```
GET    /api/assets
POST   /api/assets
GET    /api/assets/:id
PUT    /api/assets/:id

GET    /api/employees
POST   /api/employees

GET    /api/clients

GET    /api/departments
POST   /api/departments

GET    /api/locations
POST   /api/locations

GET    /api/vendors
POST   /api/vendors

GET    /api/assignments
POST   /api/assignments

GET    /api/repair-jobs
POST   /api/repair-jobs

GET    /api/returns
POST   /api/returns

GET    /api/dispositions
POST   /api/dispositions

GET    /api/invoices
POST   /api/invoices

GET    /api/documents
POST   /api/documents

GET    /api/email-log

POST   /api/import
```

---

## 4. Import Flow

```
Upload .xlsx
  -> route handler reads multipart file
  -> parser loads workbook
  -> sheet detector keeps MASTER / OS / ZEN / ALTER DOMAS / OLD LAPTOP / SALE
  -> row parser normalizes:
       - status
       - lap_no -> asset_category
       - from_source -> source_chain
       - accessories text -> canonical accessory values
       - numeric/date values
  -> duplicate detector uses laptop_id first, lap_no second
  -> missing-field detector rejects rows missing both laptop_id and lap_no
  -> import_runs summary is stored
  -> audit_log records IMPORT event
```

---

## 5. Design Notes

- Invoice fields are stored in `invoices`, not embedded in `assets`.
- Sale and scrap share `disposition_records`, differentiated by `DispositionType`.
- Returns are explicit records in `return_records`, not only assignment updates.
- `email_log` is a Phase 2 placeholder and should only be queued against, never sent directly from workflow code.
