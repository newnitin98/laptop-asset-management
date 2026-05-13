# WORKFLOW MAP — ITAM System
# Shared memory layer for Claude, Codex, Antigravity

## Purpose
All user-facing workflows. Each workflow = a set of DB operations + optional email triggers.

---

## WORKFLOW 1 — ASSIGN LAPTOP

**Trigger:** IT Admin / Coordinator assigns laptop to employee.
**Pre-condition:** asset.status = READY_DISPATCH | PENDING_CLEARANCE

```
INPUT:
  asset_id, employee_name, employee_id, department, station,
  client_id, issue_date, accessories[], from_source

STEPS:
  1. Validate asset.status is assignable
  2. UPSERT employees (employee_id as unique key)
  3. INSERT assignments (is_active=TRUE, issue_date, station, from_source, accessories)
  4. UPDATE assets SET status='ACTIVE', updated_at=NOW()
  5. INSERT audit_log (action='ASSIGN')
  6. [Phase 2] Queue assignment email to employee

OUTPUT:
  assignment_id, confirmation
```

---

## WORKFLOW 2 — RETURN LAPTOP

**Trigger:** Employee or coordinator marks laptop as returned.
**Pre-condition:** assignment where is_active=TRUE and asset.status in ACTIVE | CLIENT_ASSIGNED

```
INPUT:
  asset_id, return_date, return_condition, return_notes, missing_accessories[]

STEPS:
  1. Find active assignment for asset
  2. UPDATE assignments SET is_active=FALSE, return_date, return_condition, return_notes
  3. Determine next status:
       GOOD → READY_DISPATCH
       DAMAGED → REPAIR_PENDING
       INCOMPLETE → READY_DISPATCH (log missing items)
  4. UPDATE assets SET status=<next_status>
  5. INSERT audit_log (action='RETURN')
  6. [Phase 2] Queue return confirmation email

OUTPUT:
  next_status, assignment_closed_id
```

---

## WORKFLOW 3 — HANDOVER (Return + Assign in one transaction)

**Trigger:** Device moves from Employee A to Employee B.

```
INPUT:
  asset_id,
  return: { return_date, condition, notes },
  assign: { employee_name, employee_id, dept, station, issue_date, from_source }

STEPS:
  1. Execute WORKFLOW 2 (Return) → status = READY_DISPATCH
  2. Execute WORKFLOW 1 (Assign) immediately after
  3. Append new actor to assets.source_chain JSONB
  4. INSERT audit_log (action='HANDOVER', notes=A→B)
  5. [Phase 2] Queue outgoing email to A + incoming email to B

OUTPUT:
  old_assignment_id, new_assignment_id
```

---

## WORKFLOW 4 — SEND TO REPAIR

**Trigger:** IT Admin sends damaged laptop to ZEN Computers.
**Pre-condition:** asset.status = REPAIR_PENDING | ACTIVE

```
INPUT:
  asset_id, issue_desc, sent_date, repair_partner (default: ZEN COMPUTERS),
  parts_expected[]

STEPS:
  1. Close active assignment if any (WORKFLOW 2 with condition=DAMAGED)
  2. INSERT repair_jobs (status=OPEN, issue_desc, sent_date, repair_partner)
  3. UPDATE assets SET status='AT_REPAIR'
  4. INSERT audit_log (action='REPAIR')
  5. [Phase 2] Queue repair dispatch email to IT Admin

OUTPUT:
  repair_job_id
```

---

## WORKFLOW 5 — REPAIR COMPLETE

**Trigger:** Repair partner confirms laptop repaired.

```
INPUT:
  repair_job_id, received_date, parts_used, repair_cost, status (COMPLETED | CANNOT_REPAIR)

STEPS:
  1. UPDATE repair_jobs SET received_date, parts_used, repair_cost, status
  2. If COMPLETED:
       UPDATE assets SET status='READY_DISPATCH'
  3. If CANNOT_REPAIR:
       UPDATE assets SET status='DECOMMISSIONED'
  4. INSERT audit_log (action='REPAIR_COMPLETE')
  5. [Phase 2] Queue repair complete email

OUTPUT:
  asset new status
```

---

## WORKFLOW 6 — SELL ASSET

**Trigger:** IT Admin marks asset as sold.
**Pre-condition:** asset.status = AT_REPAIR | READY_DISPATCH | DECOMMISSIONED (for old laptops)

```
INPUT:
  asset_id, buyer, sale_date, sale_price, notes

STEPS:
  1. INSERT sale_records (buyer, sale_date, sale_price, notes)
  2. UPDATE assets SET status='SOLD'
  3. INSERT audit_log (action='SELL')

OUTPUT:
  sale_record_id
```

---

## WORKFLOW 7 — SCRAP ASSET

**Trigger:** IT Admin decommissions laptop.

```
INPUT:
  asset_id, reason, scrap_date

STEPS:
  1. UPDATE assets SET status='DECOMMISSIONED', status_note=reason
  2. INSERT audit_log (action='SCRAP')

OUTPUT:
  confirmation
```

---

## WORKFLOW 8 — EXCEL IMPORT

**Trigger:** IT Admin uploads Excel file.

```
INPUT:
  .xlsx file upload

STEPS:
  1. INSERT import_runs (status=RUNNING)
  2. Parse all sheets — identify each by name pattern
  3. For each sheet → extract rows using IMPORT_MAPPING rules
  4. Normalise status strings via status map
  5. Parse FROM column → source_chain array
  6. Parse accessories column → JSON array
  7. Dedup by laptop_id:
       EXISTS → UPDATE asset
       NEW    → INSERT asset
  8. UPSERT employees by employee_id
  9. Create assignments for rows with employee names + active status
  10. UPDATE import_runs (status=COMPLETE, counts, errors)
  11. INSERT audit_log (action='IMPORT', entity_type='import_run')

OUTPUT:
  import summary: inserted, updated, skipped, errors[]
```

---

## WORKFLOW 9 — CLIENT VIEW

**Trigger:** Client Manager opens their dashboard.

```
INPUT:
  client_id (from session / role)

STEPS:
  1. SELECT assets WHERE client_id = ?
  2. JOIN assignments WHERE is_active = TRUE
  3. JOIN employees
  4. Return with status counts

OUTPUT:
  Asset list filtered by client
  Summary: total / active / repair / dispatch / sold
```

---

## WORKFLOW 10 — WARRANTY ALERT (Phase 2, Scheduled)

**Trigger:** Daily cron at 08:00 IST

```
STEPS:
  1. SELECT assets WHERE purchase_year end ≤ NOW() + 90 days AND status != 'SOLD'
  2. Group by urgency: 90 days, 30 days, 7 days
  3. [Phase 2] Send warranty expiry email to IT Admin

OUTPUT:
  Email with asset table
```

---

## STATUS TRANSITION RULES (quick ref)

```
READY_DISPATCH    → ACTIVE          via: assign()
ACTIVE            → READY_DISPATCH  via: return() [good condition]
ACTIVE            → REPAIR_PENDING  via: return() [damaged]
ACTIVE            → AT_REPAIR       via: sendToRepair() [skip pending]
ACTIVE            → SOLD            via: sell()
ACTIVE            → HOLD            via: hold()
REPAIR_PENDING    → AT_REPAIR       via: sendToRepair()
AT_REPAIR         → READY_DISPATCH  via: repairComplete()
AT_REPAIR         → DECOMMISSIONED  via: cannotRepair()
HOLD              → ACTIVE          via: resumeAssign()
HOLD              → READY_DISPATCH  via: releaseHold()
  ANY               → LOST            via: markLost()
  ANY               → DECOMMISSIONED  via: scrap()
  ```

---

## 2026-05-08 Workflow Implementation Update

### Handover
- Route: `POST /api/assets/:id/handover`
- Service: `src/lib/workflows/handover.ts`
- Current implementation:
  - Allowed source statuses: `ACTIVE`, `CLIENT_ASSIGNED`
  - Rejects `DAMAGED` handovers and routes those cases to repair workflow instead
  - Closes the outgoing assignment
  - Creates `asset_returns` record
  - Creates the incoming assignment in the same transaction
  - Creates `asset_documents` metadata for traceability
  - Appends a handover marker to `assets.source_chain`
  - Writes audit entries for assignment close, return, new assignment, document, and asset update

### HOLD / Reserve
- Route: `POST /api/assets/:id/hold`
- Service: `src/lib/workflows/status.ts -> holdAssetWorkflow()`
- Current implementation:
  - Allowed source statuses: `READY_DISPATCH`, `PENDING_CLEARANCE`, `ACTIVE`, `CLIENT_ASSIGNED`
  - Stores hold reason, release date, and requester details inside `assets.status_note`
  - Writes asset audit log entry

### LOST
- Route: `POST /api/assets/:id/lost`
- Service: `src/lib/workflows/status.ts -> markAssetLostWorkflow()`
- Current implementation:
  - Blocks lost transition from `SOLD` and `DECOMMISSIONED`
  - Closes active assignment if present
  - Creates or updates `asset_returns` trace row with `next_status=LOST`
  - Stores reported-by, loss date, remarks, and reference in `assets.status_note`
  - Writes assignment, return-record, and asset audit log entries

### CSV Export
- Route: `GET /api/export?report=<key>`
- Service: `src/lib/services/exports.ts`
- Current implementation:
  - Supports `assets`, `employees`, `assignments`, `repairs`, `dispositions`, `invoices`, and `audit`
  - Applies role-based permission checks per dataset
  - Blocks `EMPLOYEE` role from global export
  - Applies client scoping for non-super-admin users

## 2026-05-08 P1 Hardening Refresh

### Date-only parsing
- `src/lib/workflows/shared.ts -> parseDateInput()`
- Current implementation:
  - Uses UTC noon for `YYYY-MM-DD` values so the stored calendar date remains stable for IST and other time zones

### Import closure traceability
- `src/lib/workflows/import.ts -> syncAssignment()`
- Current implementation:
  - When import deactivates an active assignment, it now also creates or updates `asset_returns`
  - Assignment closure is audited instead of silently flipping `is_active=false`

### Workbook deduplication
- `src/lib/workflows/import.ts -> commitImportFile()`
- Current implementation:
  - Computes SHA256 for uploaded workbook bytes
  - Stores hash in `import_runs.workbook_hash`
  - Blocks duplicate `RUNNING` or `COMPLETE` workbook commits unless `force=true` is sent
