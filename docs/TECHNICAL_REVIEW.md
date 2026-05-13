# TECHNICAL REVIEW — ITAM System
**Reviewer:** Lead Product Architect (Claude)  
**Date:** 2026-05-07  
**Reviewed against:** docs/PRD.md, docs/SYSTEM_DESIGN.md, docs/DATABASE_SCHEMA.md, graphify/workflow-map.md, graphify/feature-dependency-map.md  
**Handoff reviewed:** Codex integration pass — dashboard wiring, workflow endpoints, import orchestration

---

## Summary

The backend foundation is solid. Schema, workflow functions, import pipeline, and audit wiring are all structurally correct and match the graphify spec. Three critical gaps block every demo or production scenario: **no real authentication**, **no handover workflow**, and **the dashboard is fully hardcoded static data**. The export is a named stub. Several P1 issues are feature-dependency-map entries marked ✅ DONE that are not actually implemented.

---

## P0 — Must Fix Before Demo

### P0-01 — Dashboard is hardcoded static data
**Evidence:** `src/app/(dashboard)/page.tsx` lines 22, 31, 43, 50 — literal numbers `437`, `392`, `28`, `17`. "Recent Activity" section renders `[1,2,3,4,5].map(i => "Laptop Assigned / Asset LAP-10{i}")`. The fleet-by-client chart area is `[ Chart Placeholder ]`.  
**Impact:** Every demo metric is fake. The system cannot show real import results, real statuses, or real client data on the first screen a stakeholder sees.  
**Fix:** Replace card values with `GET /api/dashboard/summary` (needs to be created) returning `GROUP BY status` counts. Replace recent activity with last 5 `audit_log` rows. Replace chart placeholder with a real `GET /api/clients` breakdown.

---

### P0-02 — Authentication is completely absent; every route is publicly accessible
**Evidence:** No `src/middleware.ts`. No `src/app/api/auth/[...nextauth]/route.ts`. No NextAuth configuration. `src/app/(auth)/login/page.tsx` uses `<Link href="/">Sign In</Link>` — clicking the button redirects without checking credentials. `src/app/(dashboard)/layout.tsx` has no session guard. `grep -r "getServerSession\|useSession\|NextAuth"` returns zero results across all source files.  
**Impact:** Any user can reach `GET /api/assets`, `POST /api/assets/:id/assign`, `POST /api/assets/:id/sell`, or `GET /api/audit-log` without authentication. This is a data exposure and write-access vulnerability on a production system handling enterprise asset data. The feature-dependency-map lists "Auth / roles (NextAuth)" in Layer 0 without a ✅ DONE date — it was never completed.  
**Fix:** Implement NextAuth. Add `src/middleware.ts` to protect all `/api/*` and `/(dashboard)/*` routes. Add `getServerSession` check to dashboard layout.

---

### P0-03 — Handover workflow (Workflow 3) is completely missing
**Evidence:** `ls src/lib/workflows/` — no `handover.ts`. No `/api/assets/[id]/handover` route. No handover UI page under `src/app/(dashboard)/workflows/`. The feature-dependency-map row `| Handover workflow | Assign + Return workflows | Must be atomic transaction |` has no ✅ DONE marker.  
**Impact:** The handover is the most frequent lifecycle event in this system (every device re-assignment without a recovery step). The workflow-map defines it as an atomic transaction: close old assignment + create new one + update source_chain in a single DB transaction with ROLLBACK on failure. Without it, coordinators must manually trigger a return then a separate assign, creating a window where the asset has no owner, and losing the source_chain audit trail of A→B.  
**Fix:** Create `src/lib/workflows/handover.ts` per HANDOVER_WORKFLOW.md spec. Create `POST /api/assets/[id]/handover` route. Create `/workflows/handover` UI page.

---

### P0-04 — Export is a named stub
**Evidence:** `src/lib/services/exports.ts` returns `{ status: "PENDING_IMPLEMENTATION", message: "Export generation will be connected..." }`. The Reports page sends requests to this endpoint and receives this payload. feature-dependency-map marks "Export to Excel | All views | ✅ DONE — 2026-05-07".  
**Impact:** The `✅ DONE` mark in the dependency map is false. PRD §6 lists "Data export: Excel + CSV" as a non-functional requirement. Enterprise demo without a working export is a blocker — the whole pitch is replacing Excel with a system that can also produce Excel output.  
**Fix:** Remove the `✅ DONE` marker from feature-dependency-map. Implement using `exceljs` or the existing `xlsx` dependency already in use by the import pipeline. Minimum: full inventory export. Per-client export can be P1.

---

### P0-05 — HOLD and LOST workflow transitions have no implementation
**Evidence:** `workflow-map.md` defines four transitions: `hold()`, `resumeAssign()`, `releaseHold()`, `markLost()`. None exist in `src/lib/workflows/`. No API route exists for `/api/assets/[id]/hold` or `/api/assets/[id]/mark-lost`. The `ensureAllowedStatus()` calls in existing workflows correctly reference HOLD as an allowed source status (e.g., sell from HOLD) — but there is no way to get an asset into HOLD state via the system.  
**Impact:** 12 assets in the real Excel data have HOLD statuses (e.g., `Navin handover dhairya canada # hold`). These import correctly with `status=HOLD` but cannot be managed — no way to release, reassign, or escalate them. LOST is also not actionable.  
**Fix:** Add `src/lib/workflows/hold.ts` with `holdAsset()`, `releaseHold()`, `markLost()`. Add routes. Add UI actions on the asset detail page.

---

## P1 — Should Fix Before Production

### P1-01 — All workflow route handlers return HTTP 400 for all errors; status gate violations should be 422
**Evidence:** `src/app/api/assets/[id]/assign/route.ts` line 15: `errorResponse(..., 400)`. Same pattern in return, repair, sell, scrap routes. The `ensureAllowedStatus()` throws `WorkflowError` with code `INVALID_STATUS_TRANSITION`. AGENTS.md §5.3 explicitly states: *"Status gate failures return HTTP 422 with `{ code: 'INVALID_STATUS_TRANSITION', currentStatus, attemptedAction }`"*.  
**Fix:** In route catch blocks, check `error instanceof WorkflowError` → 422, `error instanceof ValidationError` → 400, `error instanceof z.ZodError` → 400, else → 500. Do not expose raw error messages in production.

---

### P1-02 — Raw Prisma error messages are returned to the client
**Evidence:** All route catch blocks: `error instanceof Error ? error.message : "..."`. A Prisma unique constraint violation would return the raw Prisma error string including table name, column name, and constraint name. A DB connection failure would return the connection string path.  
**Fix:** In production (`NODE_ENV === 'production'`), map known error types to safe messages. Prisma errors (`error.code` starting with `P`) should return `"A database error occurred"`. Log full errors server-side only.

---

### P1-03 — `audit_log.changedBy` is never populated
**Evidence:** `src/lib/audit.ts` — `buildAuditLogEntry()` never receives a `changedBy` value because there is no auth session. All audit log rows will have `changedBy = null`. PRD §4.4 requires "Status change logs with timestamp, changed_by, notes."  
**Fix:** Once auth (P0-02) is implemented, pass `session.user.email` or `session.user.id` into `buildAuditLogEntry()` from workflow callers.

---

### P1-04 — `email_log` queue is never written to from any workflow
**Evidence:** `grep -rn "emailLog" src/lib/workflows/*.ts` — zero results. All workflows in `assign.ts`, `return.ts`, `repair.ts`, `disposition.ts` have comments in graphify/automation-flow.md like `→ [Phase 2] Queue email: assignment-issued.html` but no code inserts into `email_log`.  
**Impact:** Phase 2 email automation requires Phase 1 to have populated `email_log` entries with status=`QUEUED`. If Phase 1 ships without queue inserts, Phase 2 cannot be enabled by just adding a queue worker — all historical events will be missing from the queue.  
**Fix:** In each workflow, after the main transaction succeeds, insert `email_log` rows with `status='QUEUED'` and `payload` containing the full email context. These are fire-and-forget INSERTs (outside the workflow transaction). Controlled by `ENABLE_EMAIL` feature flag.

---

### P1-05 — Import runs all rows in a single Prisma transaction; a single failure aborts all 437 rows
**Evidence:** `src/lib/workflows/import.ts` wraps the entire `for (const row of summary.rows)` loop inside `db.$transaction(async (tx) => {...})`. If row 200 fails (e.g., a Prisma unique constraint edge case), all 199 previously committed rows are rolled back.  
**Impact:** The import spec in automation-flow.md says: *"Collect errors per row"* — implying per-row error collection with partial success. A single malformed row destroys an entire import run.  
**Fix:** Run the transaction per row (or in batches of ~50). Collect errors in an array. Always update `import_runs` at the end with the actual counts. Rows that error are logged and skipped; the rest commit successfully.

---

### P1-06 — Client fleet view page and ZEN view page are missing
**Evidence:** `ls src/app/(dashboard)/` — no `clients/` subdirectory, no client detail page. feature-dependency-map shows `| Client fleet view | Asset CRUD + Client management |` with no ✅ marker. `GET /api/assets` has no `clientId` query parameter filter in `src/lib/services/assets.ts`.  
**Impact:** PRD §4.8 explicitly requires "Per-client filtered views matching current sheet tabs (TESSELL, JUPITOR, KINECTIVE, ALTER DOMAS, AMD Office, OS)." Client managers cannot see their own fleet.  
**Fix:** Add `clientId?: string | null` to `AssetListFilters`. Add `GET /api/assets?clientId=<id>` filter. Create `src/app/(dashboard)/clients/page.tsx` and `src/app/(dashboard)/clients/[id]/page.tsx`.

---

### P1-07 — No pagination on any list endpoint
**Evidence:** `listAssets()` uses `db.asset.findMany()` with no `take` or `skip`. Same for employees, repairs. With 437 assets at import, and the fleet growing, this will become a slow query and a large payload.  
**Impact:** Performance degrades as data grows. PRD NFR: "Page load (dashboard) < 2 seconds." A single `findMany` over 1000+ asset rows with JOINs will exceed this.  
**Fix:** Add `page?: number` and `limit?: number` (default 50) to all list filters. Return `meta.total`, `meta.page`, `meta.pages` in response for UI pagination.

---

### P1-08 — Test coverage is critically insufficient
**Evidence:** Only 2 test files exist: `tests/unit/import/parser.test.ts` (49 lines) and `tests/unit/import/status-map.test.ts` (35 lines). No tests for: `assign.ts` workflow, `return.ts` workflow, `repair.ts` workflow, `disposition.ts` workflow, status gate validation, dedup logic edge cases, handover atomicity, any API route. AGENTS.md §8 requires unit tests for every workflow, status gate, and API route.  
**Fix:** Add `tests/unit/workflows/assign.test.ts`, `return.test.ts`, `repair.test.ts`, `disposition.test.ts`, `hold.test.ts`. Add `tests/unit/workflows/status-gate.test.ts` covering all 11 invalid transitions. Add integration tests for at least the import and assign API routes.

---

### P1-09 — Assign form cannot create a new employee; only shows existing employees
**Evidence:** `src/app/(dashboard)/workflows/assign/page.tsx` — the employee field is a `<select>` of existing employees from `/api/employees`. The workflow code (`assign.ts`) supports `employeeCode` and `employeeName` for UPSERT-creating new employees. The UI does not expose this.  
**Impact:** When assigning a laptop to a new hire who isn't in the system yet, the coordinator must first navigate elsewhere to create the employee, then return to assign. This breaks the simple workflow the system is meant to provide.  
**Fix:** Add an "Add new employee" toggle on the assign form. When toggled, show `employeeName`, `employeeCode`, `department`, `station` fields instead of the select.

---

### P1-10 — `parseDateInput()` produces UTC midnight dates which appear as prior day in IST
**Evidence:** `src/lib/workflows/shared.ts` line: `return new Date(\`${value}T00:00:00.000Z\`)`. For a user in IST (UTC+5:30), `2026-05-07T00:00:00.000Z` renders as `2026-05-06` in local time. All `issue_date`, `return_date`, `sent_date` will appear one day early for all Indian users.  
**Fix:** Use `${value}T12:00:00.000Z` (noon UTC) to avoid date boundary issues, or store as a plain date string and handle display formatting in the presentation layer without timezone conversion.

---

## P2 — Future Enhancement

### P2-01 — No role-based access control (RBAC) enforcement
**Description:** PRD §3 defines 5 roles (IT Admin, Coordinator, Client Manager, Finance, Repair Partner). There is no enforcement: a Client Manager can call `POST /api/assets/:id/sell`, a Finance user can create assignments, etc. Once auth is added (P0-02), middleware should enforce role-based route permissions.  
**Fix:** After auth, add role checks per endpoint group. Client Manager → read-only, clientId-scoped. Finance → read-only on invoices + export. Repair Partner → repair-jobs only.

---

### P2-02 — Source chain (`source_chain`) is stored but never displayed in the UI
**Description:** The FROM field parser correctly produces `source_chain: ["AMZ","soneji","Pranav","AMD Office"]`. This is the audit trail of who touched the device. No UI renders it. It is invisible to users.  
**Fix:** On the asset detail page, render `source_chain` as a timeline/breadcrumb. This is a key differentiator from Excel — the history of handoffs is now visual.

---

### P2-03 — Accessories are read-only after import; no update UI
**Description:** Accessories are imported correctly as a JSONB array. There is no form to update accessories on an asset (e.g., "Mouse returned, bag kept"). The assign form shows accessories as a static display list.  
**Fix:** Add accessory checkboxes to the return form (which accessories came back) and to the assign form (which accessories are being sent). Update `assignments.accessories_sent` or `assets.accessories` on each event.

---

### P2-04 — Multi-device employees (OK IN USE-1/OK IN USE-2) have no UI representation
**Description:** The original Excel data has employees with multiple devices. The assignment unique index (`WHERE is_active = TRUE`) enforces one active assignment per asset — but an employee can have multiple active assignments (one per device). There is no UI to show "Employee X has 2 devices."  
**Fix:** On the employee detail page, show all active assignments. On the assign form, warn if the selected employee already has an active assignment.

---

### P2-05 — No `GET /api/dashboard/summary` endpoint exists
**Description:** The dashboard needs aggregate counts by status, by client, and recent audit events. No such endpoint is defined or implemented. SYSTEM_DESIGN.md §6 lists `GET /api/dashboard/summary`.  
**Fix:** Add `src/app/api/dashboard/summary/route.ts` returning status counts, client breakdown, and last 5 audit log entries.

---

### P2-06 — Email template settings page is static mockup
**Description:** `src/app/(dashboard)/settings/email-templates/page.tsx` lists template names with no content, no edit capability, no "send test" button, and no connection to `email_log` or any backend.  
**Fix:** Phase 2 task. For now, remove the page or mark it clearly as "Coming in Phase 2" rather than leaving an empty settings section that implies it works.

---

### P2-07 — `READY For Dispatch` (mixed case with space after "Dispatch") is in the Excel but the status-map has only `READY FOR DISPATCH`
**Description:** The status-map normalises input to uppercase before lookup, so `READY For Dispatch` → `READY FOR DISPATCH` → maps to `READY_DISPATCH`. This is correctly handled. However, `"READY For Dispatch"` (with a trailing space) is NOT in the map and relies on `trim()` being called upstream. Verify `normalizeStatus` always trims before lookup.  
**Fix:** Confirm `normalizeStatus` does `input.trim().toUpperCase()` before map lookup. Add an explicit test case for trailing-space variants.

---

### P2-08 — `graphify/api-map.md` was created but not listed in AGENTS.md §2 folder structure
**Description:** Codex created `graphify/api-map.md` as part of its handoff. AGENTS.md §2 does not mention this file. Other agents cannot discover it.  
**Fix:** Update AGENTS.md §2 to add `graphify/api-map.md` to the folder structure listing.

---

## Issue Count Summary

| Priority | Count | Status |
|---|---|---|
| P0 | 5 | Must fix before demo |
| P1 | 10 | Must fix before production |
| P2 | 8 | Future enhancement |

---

## Feature-Dependency-Map Corrections Needed

The following entries are marked ✅ DONE but are not fully implemented:

| Feature | Marked | Actual State |
|---|---|---|
| Auth / roles (NextAuth) | Not marked | ❌ Not implemented at all |
| Handover workflow | Not marked | ❌ Not implemented at all |
| Export to Excel | ✅ DONE 2026-05-07 | 🚫 Stub only — `PENDING_IMPLEMENTATION` |
| Client fleet view | Not marked | ❌ Not implemented |
| ZEN sheet view | Not marked | ❌ Not implemented |
| Per-client export | Not marked | ❌ Not implemented |
| Dashboard summary (API) | Partial — "UI Skeleton ✅" | ⚠️ UI has hardcoded data, no API call |

---

## What IS Working Correctly

For balance, the following are confirmed solid and match the spec:

- ✅ Prisma schema matches entity-map.md exactly (all 13 models, all enums, all FKs)
- ✅ Status normalisation map is complete and case-insensitive (tested)
- ✅ FROM field parser produces correct `source_chain` arrays (tested)
- ✅ Import pipeline routes assets to correct tables by sheet name
- ✅ ZEN sheet rows auto-create `repair_jobs` on import
- ✅ SALE sheet rows auto-create `disposition_records` on import
- ✅ Invoice data normalised to separate `invoices` table (not embedded on assets)
- ✅ Assign, return, repair, sell, scrap workflows are all atomic Prisma transactions
- ✅ Status gate (`ensureAllowedStatus`) is enforced in all implemented workflows
- ✅ Audit log is inserted in every workflow transaction
- ✅ `return_records` table is populated on return and repair dispatch
- ✅ `api-response.ts` returns consistent `{ data, error, meta }` shape
- ✅ Error class hierarchy (WorkflowError, ValidationError, ImportError) is correctly typed
- ✅ Import preview/commit split works correctly (parse-only vs parse+commit)
- ✅ Import dedup by `laptop_id` first, `lap_no` second matches spec
