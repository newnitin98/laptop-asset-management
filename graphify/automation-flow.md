# AUTOMATION FLOW — ITAM System
# Shared memory layer for Claude, Codex, Antigravity

## Purpose
Maps every system event to its automated consequences. Use when building event handlers, triggers, or background jobs.

---

## EVENT → ACTION MAP

### Event: asset.status changes to ACTIVE
```
Triggered by: assign() workflow
Automatic actions:
  → INSERT audit_log (action=ASSIGN)
  → [Phase 2] Queue email: assignment-issued.html → employee + coordinator
  → [Phase 2] Queue email: assignment-cc.html → IT Admin
```

### Event: assignment.is_active changes TRUE → FALSE
```
Triggered by: return() workflow
Automatic actions:
  → Calculate next asset.status (GOOD=READY_DISPATCH, DAMAGED=REPAIR_PENDING)
  → UPDATE asset.status
  → INSERT audit_log (action=RETURN)
  → [Phase 2] Queue email: return-confirmation.html → employee
  → [Phase 2] Queue email: return-alert.html → IT Admin
```

### Event: asset.status changes to AT_REPAIR
```
Triggered by: sendToRepair() workflow
Automatic actions:
  → INSERT repair_jobs (status=OPEN)
  → INSERT audit_log (action=REPAIR)
  → [Phase 2] Queue email: repair-dispatched.html → IT Admin + Coordinator
```

### Event: repair_jobs.status changes to COMPLETED
```
Triggered by: repairComplete() workflow
Automatic actions:
  → UPDATE asset.status = READY_DISPATCH
  → INSERT audit_log (action=REPAIR_COMPLETE)
  → [Phase 2] Queue email: repair-completed.html → IT Admin
```

### Event: repair_jobs.status changes to CANNOT_REPAIR
```
Triggered by: cannotRepair() workflow
Automatic actions:
  → UPDATE asset.status = DECOMMISSIONED
  → INSERT audit_log (action=DECOMMISSION)
  → [Phase 2] Queue email: cannot-repair.html → IT Admin
```

### Event: asset.status changes to SOLD
```
Triggered by: sell() workflow
Automatic actions:
  → INSERT sale_records
  → INSERT audit_log (action=SELL)
  → No email
```

### Event: import_runs.status changes to COMPLETE
```
Triggered by: importExcel() workflow
Automatic actions:
  → INSERT audit_log (action=IMPORT, entity_type=import_run)
  → [Phase 2] Queue email: import-complete.html → IT Admin with summary
```

---

## SCHEDULED JOBS (Phase 2)

### Job: warranty_expiry_check
```
Schedule: Daily 08:00 IST
Query:
  SELECT assets WHERE
    purchase_year end year ≤ CURRENT_YEAR + 1
    AND status NOT IN ('SOLD', 'DECOMMISSIONED', 'LOST')
Actions:
  Group into: 7 days, 30 days, 90 days
  Send: warranty-expiry.html → IT Admin
```

### Job: payment_due_check
```
Schedule: Weekly Monday 09:00 IST
Query:
  SELECT assets WHERE
    bill_amt > 0
    AND (bill_amt - paid_amt) > 0
    AND payment_date <= NOW() + INTERVAL '7 days'
Actions:
  Send: payment-reminder.html → Finance
```

### Job: stale_status_check
```
Schedule: Weekly Sunday 08:00 IST
Query:
  SELECT assets WHERE
    status IN ('REPAIR_PENDING', 'IN_TRANSIT', 'HOLD')
    AND updated_at < NOW() - INTERVAL '14 days'
Actions:
  Send: stale-status-alert.html → IT Admin
  (Flags assets stuck in a status for > 14 days)
```

---

## EMAIL QUEUE FLOW

```
Event fires
    │
    ▼
INSERT email_log (status=QUEUED, template, recipient, payload)
    │
    ▼
Job Queue (BullMQ / pg-boss) picks up job
    │
    ▼
Render template with payload
    │
    ▼
Send via SendGrid / SMTP
    │
    ├── SUCCESS → UPDATE email_log SET status=SENT, sent_at=NOW()
    │
    └── FAIL → Retry (max 3 times, exponential backoff)
                 After 3 fails → UPDATE email_log SET status=FAILED, error=<msg>
                 Alert IT Admin
```

---

## IMPORT PIPELINE FLOW

```
Upload .xlsx file
    │
    ▼
INSERT import_runs (status=PENDING)
    │
    ▼
Parse sheet names → route each sheet
    │
    ├── MASTER sheet → primary import
    │       ├── Extract rows (skip header rows 0,1)
    │       ├── Normalise status via status map
    │       ├── Parse FROM → source_chain JSON
    │       ├── Parse accessories → JSON array
    │       ├── UPSERT assets (dedup on laptop_id)
    │       ├── UPSERT employees (dedup on employee_id)
    │       └── INSERT/UPDATE assignments
    │
    ├── ZEN sheet → repair partner data
    │       ├── UPSERT assets
    │       └── INSERT repair_jobs where status = AT_REPAIR
    │
    ├── ALTER DOMAS sheet → client fleet
    │       └── UPSERT assets with client_id = ALTER_DOMAS
    │
    ├── OLD LAPTOP sheet → legacy assets
    │       └── UPSERT assets with status = DECOMMISSIONED (if sold/lost)
    │
    ├── SALE sheet → sold assets
    │       ├── UPSERT assets with status = SOLD
    │       └── INSERT sale_records
    │
    ├── OS-8+4=12 → MacBook fleet (different column order)
    │       └── UPSERT assets (map to canonical columns)
    │
    └── SUMMARY, ACTION, MAC, AMD Office, TESSELL, JUPITOR, KINECTIVE
            → SKIP (views or duplicates of MASTER)
    │
    ▼
Collect errors per row
    │
    ▼
UPDATE import_runs (status=COMPLETE, counts, errors JSON)
    │
    ▼
INSERT audit_log (action=IMPORT)
```

---

## HANDOVER ATOMIC TRANSACTION

```
BEGIN TRANSACTION
  1. UPDATE assignments SET is_active=FALSE, return_date, return_condition WHERE asset_id=X AND is_active=TRUE
  2. UPDATE assets SET status='READY_DISPATCH' WHERE id=X
  3. UPSERT employees (new employee)
  4. INSERT assignments (new employee, is_active=TRUE)
  5. UPDATE assets SET status='ACTIVE', source_chain=JSONB_APPEND(...) WHERE id=X
  6. INSERT audit_log (action='HANDOVER')
COMMIT

On failure → ROLLBACK all steps
```

---

## STATUS GATE (Validation before any workflow)

All workflows must pass this gate before executing:

```
ASSIGN requires:    status IN (READY_DISPATCH, PENDING_CLEARANCE)
RETURN requires:    assignment.is_active = TRUE
REPAIR requires:    status IN (ACTIVE, REPAIR_PENDING, HOLD)
SELL requires:      status IN (AT_REPAIR, READY_DISPATCH, DECOMMISSIONED, HOLD)
SCRAP requires:     status NOT IN (ACTIVE, SOLD)
HANDOVER requires:  assignment.is_active = TRUE for source employee
```
