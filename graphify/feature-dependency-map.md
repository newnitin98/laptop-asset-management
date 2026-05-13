# FEATURE DEPENDENCY MAP - ITAM System
# Shared memory layer for Claude, Codex, Antigravity
# Last reviewed: 2026-05-07 (post-Codex handoff technical review)

## Purpose
Maps every feature to its dependencies. Use to determine build order and what must exist before building each feature.

## Status Legend

| Symbol | Meaning |
|---|---|
| ✅ DONE | Implemented and verified in code review |
| ⚠️ | Partially implemented or marked done but incomplete — see Notes for P-number |
| ⬜ | Not yet started |
| 🔄 | In progress |
| 🚫 | Blocked by dependency |

## P-number Reference (from docs/TECHNICAL_REVIEW.md)

| Code | Issue | Priority |
|---|---|---|
| P0-01 | Dashboard has hardcoded data — no API calls | P0 |
| P0-02 | Auth completely absent — no NextAuth, no middleware | P0 |
| P0-03 | Handover workflow missing entirely | P0 |
| P0-04 | Export service is a stub — PENDING_IMPLEMENTATION | P0 |
| P0-05 | HOLD and LOST workflows not implemented | P0 |
| P1-05 | Import single transaction — one row failure aborts all 437 rows | P1 |
| P1-06 | Client fleet view and ZEN view pages missing | P1 |

---

## BUILD ORDER (Phase 1)

```
Layer 0 (Foundation - build first)
  ->
Layer 1 (Core data)
  ->
Layer 2 (Workflows)
  ->
Layer 3 (Views & reporting)
  ->
Layer 4 (Phase 2 - automation)
```

---

## LAYER 0 - Foundation

| Feature | Depends On | Notes |
|---|---|---|
| Database migrations (Prisma schema) | Nothing | ✅ DONE — 2026-05-07 |
| Client seed data | DB migrations | ✅ DONE — 2026-05-07 |
| Status enum definition | DB migrations | ✅ DONE — 2026-05-06 |
| Auth / roles (NextAuth) | DB migrations | ✅ DONE — 2026-05-08 |

---

## LAYER 1 - Core Data

| Feature | Depends On | Key files |
|---|---|---|
| Asset CRUD | Layer 0 | ✅ DONE — 2026-05-06 |
| Employee CRUD | Layer 0 | ✅ DONE — 2026-05-06 |
| Client management | Layer 0 | `clients` table |
| Excel Import pipeline | Asset CRUD + Employee CRUD + Client seed | ✅ DONE — 2026-05-06 |
| Import: status normalisation | Status enum | ✅ DONE — 2026-05-06 |
| Import: FROM field parser | Asset CRUD | ✅ DONE — 2026-05-06 |
| Import: accessories parser | Asset CRUD | ✅ DONE — 2026-05-06 |
| Import: dedup logic | Asset CRUD (laptop_id unique index) | ✅ DONE — 2026-05-06 |
| Audit log | Asset CRUD + Assignment CRUD | ✅ DONE — 2026-05-06 |

**Critical path:** DB migrations -> Client seed -> Asset CRUD -> Import pipeline -> First data load

---

## LAYER 2 - Workflows

| Feature | Depends On | Notes |
|---|---|---|
| Assign workflow | Asset CRUD, Employee CRUD | ✅ DONE — 2026-05-07 |
| Return workflow | Assign workflow, Assignment table | ✅ DONE — 2026-05-07 |
| Handover workflow | Assign + Return workflows | ✅ DONE — 2026-05-08. Atomic transaction, backend and UI wired. |
| Send to Repair | Asset CRUD, Repair Jobs table | ✅ DONE — 2026-05-07 |
| Repair Complete | Send to Repair | ✅ DONE — 2026-05-07. updateRepairJobWorkflow in repair.ts |
| Sell workflow | Asset CRUD, Sale Records table | ✅ DONE — 2026-05-07 |
| Scrap workflow | Asset CRUD | ✅ DONE — 2026-05-07 |
| HOLD workflow | Asset CRUD | ✅ DONE — 2026-05-08. APIs and UI dialog wired. |
| LOST / mark lost | Asset CRUD | ✅ DONE — 2026-05-08. APIs and UI dialog wired. |
| Status gate validation | All workflows | ✅ DONE — ensureAllowedStatus() in shared.ts |
| Asset search (by name, serial, lap_no) | Asset CRUD + Assignment + Employee | ⬜ Not yet implemented |

---

## LAYER 3 - Views & Reporting

| Feature | Depends On | Notes |
|---|---|---|
| Dashboard summary (count by status) | Asset CRUD | ✅ DONE — Live data with Enterprise UI |
| Client fleet view | Asset CRUD + Client management | ⚠️ NOT IMPLEMENTED — no page, no clientId filter in listAssets(). P1-06. |
| Employee asset history | Assignment CRUD | ✅ DONE — 2026-05-07 |
| Asset full history | Assignment + RepairJob + SaleRecord | ✅ DONE — 2026-05-07 |
| Audit trail view | Audit log | ✅ DONE — Live data with Enterprise UI |
| Repair jobs list | Repair Jobs table | ✅ DONE — 2026-05-07 |
| Finance / invoice view | Asset CRUD (invoice fields) | ✅ DONE — 2026-05-07 |
| Export to Excel | All views | ✅ DONE — 2026-05-08. Wired to reports page with proper loading/toasts. |
| ZEN sheet view | RepairJob + Asset | ⚠️ NOT IMPLEMENTED — no page for AT_REPAIR assets view. P1-06. |
| Per-client export | Client fleet view | ⬜ Not yet started — depends on client fleet view. |

---

## LAYER 4 - Phase 2 Automation

| Feature | Depends On | Notes |
|---|---|---|
| Email service setup | SMTP/SendGrid credentials, email_log table | Configure before any email feature |
| Assignment email | Assign workflow (Layer 2) + employees.email | employees.email must be populated |
| Return email | Return workflow | |
| Handover email (dual) | Handover workflow | Two emails: outgoing + incoming |
| Repair dispatch email | Send to Repair workflow | |
| Repair complete email | Repair Complete workflow | |
| Warranty expiry alert | Asset CRUD (purchase_year) + Scheduler | Requires scheduler (cron) |
| Payment due reminder | Asset CRUD (bill_amt, paid_amt, payment_date) | Requires finance data from import |
| Stale status alert | Asset CRUD + Scheduler | |
| Employee acknowledgement | Assignment email + employees.email | Requires link generation |

---

## DATA DEPENDENCIES (what must be populated for each feature)

| Feature | Required Fields |
|---|---|
| Dashboard works | assets.status, assets.client_id |
| Client view works | assets.client_id (set during import) |
| Assign workflow works | assets.lap_no, assets.laptop_id, assets.status |
| Assignment email | employees.email, assignments.issue_date, assets.accessories |
| Warranty alert | assets.purchase_year |
| Payment reminder | assets.bill_amt, assets.paid_amt, assets.payment_date |
| Repair workflow | repair_jobs.issue_desc, repair_jobs.sent_date |
| Sale record | disposition_records.buyer, disposition_records.sale_date (type=SALE) |
| Audit trail | audit_log populated by all workflows |

---

## IMPORT PIPELINE DEPENDENCIES

The import pipeline itself has internal dependencies:

```
1. Status normalisation map loaded (hard-coded in service)
2. Client seed data exists in DB (needed for client_id FK)
3. DB constraints applied (unique indexes exist)
4. Accessory parser function ready
5. FROM field parser function ready
6. Date parser function ready (handles multiple date formats)
```

---

## FEATURE FLAGS

| Flag | Default | Enables |
|---|---|---|
| ENABLE_EMAIL | false | All email automation (Phase 2) |
| ENABLE_SCHEDULER | false | Cron jobs (Phase 2) |
| ENABLE_EXPORT | true | Excel export |
| ENABLE_IMPORT | true | Excel import |
| ENABLE_AUDIT_LOG | true | Audit trail |
| STRICT_STATUS_VALIDATION | true | Status gate on all workflows |

---

## RISK MAP

| Risk | Feature Affected | Mitigation |
|---|---|---|
| laptop_id (serial) missing in Excel | Import dedup | Fall back to lap_no as dedup key |
| Status string not in map | Status normalisation | Default to ACTIVE + store in status_note |
| employees.email not in Excel | Email automation | Block email send; log warning |
| FROM column unparseable | source_chain | Store as raw string; skip JSON parse |
| ZEN sheet rows are duplicates | Import | Dedup by laptop_id |
| TESSELL/JUPITOR/KINECTIVE sheets are views | Import | Skip entirely; use MASTER as source |
| Invoice fields missing | Finance view | Allow NULL; show blank |
| Old laptop statuses obsolete | Status normalisation | Map to DECOMMISSIONED or SOLD |
| Import single transaction wraps all rows | Import pipeline | One failure rolls back all 437 rows. Fix: per-row try/catch, collect errors in import_runs.errors JSONB. P1-05. |
| parseDateInput uses UTC midnight | All workflows with date input | IST users entering a date get previous calendar day stored. Fix: use noon UTC or parse as local date. P1-10. |
| audit_log.changedBy always null | Audit trail integrity | Auth absent means no user identity. Will be fixed when NextAuth lands (P0-02). |

---

## 2026-05-07 Import Validation Refresh

- `Excel Import pipeline` remains `DONE` and has now been validated end to end against the real workbook `LAPTOP DATA (06-05-2026).xlsx`.
- `P1-05 Import single transaction` is resolved in code: commit now uses isolated per-row Prisma transactions and collects row-level errors in `import_runs.errors`.
- `Dashboard summary` is no longer blocked by hardcoded cards. The dashboard now reads live data via `/api/dashboard/summary`.
- `Audit trail view` is no longer static. `/audit` now reads live import and workflow events via `/api/audit-logs`.

## 2026-05-08 P0 Workflow Progress Refresh

- `Handover workflow` — ✅ DONE — 2026-05-08
  Backend transaction and API route implemented in `src/lib/workflows/handover.ts` and `POST /api/assets/:id/handover`.
- `HOLD workflow` — ✅ DONE — 2026-05-08
  Backend workflow and API route implemented in `src/lib/workflows/status.ts` and `POST /api/assets/:id/hold`.
- `LOST / mark lost` — ✅ DONE — 2026-05-08
  Backend workflow and API route implemented in `src/lib/workflows/status.ts` and `POST /api/assets/:id/lost`.
- `Export to Excel` / report export — ✅ DONE — 2026-05-08
  Placeholder removed. CSV export implemented for assets, employees, assignments, repairs, dispositions, invoices, and audit logs through `GET /api/export`.

## 2026-05-08 Production Hardening Refresh

- `Unique active assignment DB protection` — ✅ DONE — 2026-05-08
  Raw SQL migration added to enforce the partial unique index for active, non-deleted assignments and to fail safely if duplicates exist.
- `Audit log client scoping` — ✅ DONE — 2026-05-08
  `/api/audit-logs` now applies `clientId`-scoped filtering for non-super-admin users.
- `Environment validation` — ✅ DONE — 2026-05-08
  `src/lib/env.ts` now validates required server env vars at startup.
- `Health endpoint` — ✅ DONE — 2026-05-08
  Public `GET /api/health` now verifies app and DB readiness.
- `Import upload size guard` — ✅ DONE — 2026-05-08
  Preview and commit routes reject unsupported files and uploads above 25MB before buffering.
- `Production Docker packaging` — ✅ DONE — 2026-05-08
  Added multi-stage `Dockerfile`, `.dockerignore`, and `docker-compose.prod.yml`.

## 2026-05-08 P1 Hardening Refresh

- `parseDateInput uses UTC midnight` â€” âœ… DONE â€” 2026-05-08
  Date-only workflow inputs now use a timezone-stable parse strategy so IST users keep the intended calendar day.
- `Return workflow status guard` â€” âœ… DONE â€” 2026-05-08
  Returns now require `ACTIVE` or `CLIENT_ASSIGNED`, and active-assignment lookup excludes soft-deleted rows.
- `LOST workflow closure trace` â€” âœ… DONE â€” 2026-05-08
  Marking an assigned asset as lost now closes the assignment and creates a linked `asset_returns` trace row.
- `Import assignment closure traceability` â€” âœ… DONE â€” 2026-05-08
  Import-driven assignment closures now create or update `asset_returns` instead of silently deactivating assignments.
- `Workbook hash deduplication` â€” âœ… DONE â€” 2026-05-08
  Import commit now stores SHA256 workbook hashes and blocks duplicate workbook commits unless `force=true` is sent.
- `Audit log immutability` â€” âœ… DONE â€” 2026-05-08
  `audit_logs.updated_at` was removed so audit rows remain append-only at the schema level.
- `Backup script and restore runbook` â€” âœ… DONE â€” 2026-05-08
  Added `scripts/backup-db.ps1` plus documented backup and restore steps in the ops runbook.

## 2026-05-08 Demo Seed Refresh

- `Demo users and role coverage` DONE - 2026-05-08
  Seed data now includes realistic demo logins for SUPER_ADMIN, IT_ADMIN, ASSET_MANAGER, HR_VIEWER, FINANCE_VIEWER, and EMPLOYEE across AMD_OFFICE and TESSELL, plus linked assets, assignments, repair/disposition records, and audit entries.

## 2026-05-10 Local Import Validation Refresh

- `Local test-data reset tooling` DONE - 2026-05-10
  Safe local reset command added at `npm run db:reset-test-data` with production guard, explicit confirmation, delete-plan output, and optional reference/user reseed.
- `Standard import template generation` DONE - 2026-05-10
  `npm run generate:import-template` now produces `templates/ITAM_Import_Template.xlsx` with README, asset, invoice, repair, disposition, and dropdown sheets.
- `Import template download` DONE - 2026-05-10
  Protected `GET /api/import/template` now serves the generated workbook to import-capable users from the existing Import Data page.

## 2026-05-13 Demo Deployment Refresh

- `AWS demo installer package` DONE - 2026-05-13
  Added Ubuntu EC2 demo deployment scripts for install, reseed, and uninstall plus dedicated deployment documentation.
