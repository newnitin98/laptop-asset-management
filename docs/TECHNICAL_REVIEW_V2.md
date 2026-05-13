# TECHNICAL REVIEW V2 — ITAM Studio
# Enterprise Readiness Assessment

**Reviewed by:** Lead Architect (Claude)  
**Date:** 2026-05-08  
**Scope:** Post-Codex handoff — real Excel import, live DB wiring, per-row transactions  
**Previous review:** `docs/TECHNICAL_REVIEW.md` (2026-05-07)  
**Read artefacts:** `prisma/schema.prisma`, all `src/lib/workflows/*.ts`, all `src/lib/services/*.ts`, `src/lib/import/parser.ts`, `src/lib/import/status-map.ts`, `src/lib/workflows/import.ts`, `src/lib/db.ts`, `src/lib/errors.ts`, `src/lib/audit.ts`, all `src/app/api/**/*.ts`, all `graphify/*.md`

---

## WHAT IS GENUINELY WORKING

Before the issue list: the codebase has made real, measurable progress since V1.

| Area | Evidence |
|---|---|
| Real data in DB | 466 assets, 410 employees, 19 repairs, 27 dispositions — from real Excel |
| Per-row import isolation | P1-05 from V1 is fixed — each row has its own transaction, one failure doesn't abort all 437 rows |
| Import traceability | `[IMPORT] ROW (<id>) SHEET#ROW` in audit_log.notes on every imported entity |
| Manual-change guard | `hasManualAssetChanges()` skips rows with newer manual activity — idempotent-safe |
| Multi-sheet merge | 12 sheet types, priority-ranked merge, cross-sheet conflict detection |
| Schema maturity | 18 tables, full enum coverage, soft delete, UUID PKs, `Decimal(12,2)` money fields |
| Audit log present | Every workflow and every import row writes to audit_log in the same transaction |
| Dashboard live | `GET /api/dashboard/summary` is implemented and calls DB — P0-01 from V1 fixed |
| API contract | Consistent `{ data, error, meta }` on all 26 routes |
| Typed errors | WorkflowError / ValidationError / ImportError with typed codes |
| Status normalization | 40+ freeform Excel strings → 11 canonical DB values — tested and live |
| Zod validation | All workflow inputs validated before DB touch |
| Forward-looking schema | `approval_requests`, `notifications`, `email_logs` pre-modelled for Phase 2 |

---

## 1. ARCHITECTURE REVIEW

### Strengths
- **Layer separation is correct.** API routes are thin — all logic lives in `src/lib/workflows/` (state-changing) or `src/lib/services/` (read-only). No Prisma calls in route handlers.
- **Prisma singleton** correctly handles Next.js hot-reload with `globalThis` reference.
- **Docker-first DB** setup with `docker-compose.yml` — reproducible local environment.
- **`force-dynamic`** on all API routes — prevents stale SSG responses against live data.

### Gaps
- **No middleware.ts.** There is no authentication gate anywhere in the application. Every API route and every page is publicly accessible. This is an architecture-level P0 — the entire app is open.
- **Error handling asymmetry.** `errorResponse` defaults to `status=500`, but all workflow route handlers override to `400` regardless of error type. Status gate failures (WorkflowError) should return 422. Asset-not-found should return 404. Auth failures will need 401/403.
- **No request size limit on import.** The import route buffers the entire file (`Buffer.from(await file.arrayBuffer())`). A 50 MB Excel file could exhaust the Next.js server's memory. No `Content-Length` check or streaming parser.
- **In-memory caches in commitImportFile.** `departmentCache`, `locationCache`, `vendorCache` are `Map` instances scoped to a single function call. In a horizontally-scaled deployment (multiple Next.js instances behind a load balancer), a second concurrent import can produce duplicate upserts and race conditions. The upserts are idempotent so data corruption is unlikely, but race conditions can generate duplicate `vendor` / `department` rows before the cache is warmed.

---

## 2. DATABASE DESIGN REVIEW

### Strengths
- Full normalisation: `asset_specifications`, `asset_accessories`, `invoices` are separate tables, not JSONB blobs on the asset row.
- `Decimal(12, 2)` for all monetary fields — no float imprecision.
- Composite indexes: `(clientId, status)`, `(assetId, isActive)`, `(assetId, type)` — query patterns are anticipated.
- `approvalRequests` table pre-modelled — the PENDING_CLEARANCE → ACTIVE flow can be built without schema changes.
- `Notification` + `EmailLog` tables — Phase 2 email queue has a home.
- `ImportRun` with `RUNNING`/`COMPLETE`/`FAILED` status — import run history is preserved.

### Gaps

**Critical — no DB-level uniqueness on active assignment:**
```sql
-- What the schema has (a non-unique index):
@@index([assetId, isActive], map: "idx_asset_assignments_asset_active")

-- What is needed (a unique partial index):
CREATE UNIQUE INDEX uq_active_assignment
  ON asset_assignments(asset_id)
  WHERE is_active = TRUE AND is_deleted = FALSE;
```
The one-active-assignment-per-asset rule is enforced only in `assignAssetWorkflow`. A concurrent transaction, a direct DB write, or a bug in a future workflow can silently create two active assignments for the same asset. The DB must enforce this invariant itself.

**Dual sources of truth for hardware specs:**
- `assets.cpu / assets.ram / assets.hdd` — denormalised columns on the asset row
- `asset_specifications.cpu / asset_specifications.ram / asset_specifications.hdd` — normalised child table

Both are populated by the import. There is no FK or trigger ensuring they stay in sync. A `PATCH /api/assets/:id` that updates `asset.cpu` does not update `asset_specifications.cpu` and vice versa.

**Dual sources of truth for accessories:**
- `assets.accessories` — JSONB array (imported, used in assignment snapshot)
- `asset_accessories` — structured rows with `AccessoryType` enum and `status`

Import writes both. `syncAccessories()` soft-deletes all `asset_accessories` rows and recreates them on every import. Any manual change to an individual accessory's `status` (e.g., MISSING, DAMAGED) is destroyed on the next import.

**`AuditLog.changedBy` is a bare string with no FK:**
```prisma
changedBy  String?  @map("changed_by") @db.VarChar(200)
```
No FK to `users.id`. Cannot query "all actions by user X" reliably. Will always be `null` until auth is built. Once auth is built, it should be `userId UUID FK → users.id`.

**Missing financial integrity constraints:**
The DB allows `paid_amount > bill_amount` and `payment_date < created_at`. These are logically invalid states that can be imported from a corrupt Excel row with no rejection.

---

## 3. IMPORT WORKFLOW REVIEW

### Strengths
- Per-row transactions — one bad row doesn't abort the workbook.
- `hasManualAssetChanges()` — import will not overwrite manual edits.
- Multi-sheet merge with explicit priority rankings (`DATA_PRIORITY`, `STATUS_PRIORITY`).
- `manualReviewReasons` aggregated per merged row.
- Full import run audit at the end (`IMPORT` action on the `IMPORT_RUN` entity).

### Gaps

**`syncAccessories()` destroys manual accessory state on every import:**
```typescript
// current code — all accessories nuked on every re-import
await tx.assetAccessory.updateMany({
  where: { assetId, isDeleted: false },
  data: { isDeleted: true }
});
```
If a coordinator marks an accessory as `MISSING` or `DAMAGED` via the UI, the next import re-creates all accessories as `AVAILABLE`. Fix: only sync accessories if the import row's `accessories` array differs from the current `asset_accessories` rows.

**`parseDateInput()` uses UTC midnight — P1-10 from V1, still unresolved:**
```typescript
return new Date(`${value}T00:00:00.000Z`);
// "2023-10-15" becomes 2023-10-15T00:00:00.000Z
// In IST (UTC+5:30), this displays as Oct 14, 11:30 PM
```
All dates stored from IST inputs are one day early when displayed in IST. Fix: use noon UTC or store as `@db.Date` (which `issue_date` already is on `AssetAssignment`) without time conversion.

**`ImportRun` shows 0 rows inserted if process crashes mid-run:**
The `importRun` record is created with `rowsInserted: 0, status: RUNNING` at the start. It is only updated at the very end. If the Next.js process crashes, OOMs, or the DB connection drops mid-import, the record stays permanently in `RUNNING` with all counts at 0. No crash-recovery mechanism exists.

**No file size limit:**
`file.arrayBuffer()` with a large file will exhaust server memory. Should enforce a `Content-Length` header check before buffering (e.g., max 20 MB).

**Fixed-column SALE sheet parser is brittle:**
The `SALE` sheet parser uses `getCellValue(row, 1)`, `getCellValue(row, 2)`, etc. — hard-coded column positions. If the client adds a column before `LAP NO.`, every position shifts and all SALE rows import wrong data silently.

**No duplicate import run detection:**
The same workbook can be committed multiple times with no warning. No hash or filename+timestamp dedup. Running the same import twice correctly updates rows (idempotent), but it bloats the import run history and creates redundant audit entries.

---

## 4. AUDIT TRAIL REVIEW

### Strengths
- `buildAuditLogEntry()` is a centralized helper — no duplicated audit construction.
- Every workflow writes audit in the same transaction — audit and data change are atomic.
- Import writes `oldValue`/`newValue` with `status` on every asset upsert.
- `IMPORT_RUN` entity type tracks the entire workbook commit.
- `/api/audit-logs` is live and returns real data.

### Gaps

**`changedBy` is always null — every audit record is anonymous:**
Auth is not built. No workflow passes a user identity to `buildAuditLogEntry`. Every record's `changedBy` will be `null` until auth is threaded through all 6 workflows.

**No `entityId` filter on `listAuditLogs()`:**
```typescript
// current: only searches notes, action, entityType, changedBy
where.OR = [
  { action: { equals: query as never } },
  { entityType: { equals: query as never } },
  { changedBy: { contains: query, mode: "insensitive" } },
  { notes: { contains: query, mode: "insensitive" } }
];
```
Cannot answer "show me all audit history for asset L/1045". The most common audit query in a real ITAM system.

**No pagination — `take: 50` is the only control:**
A 466-asset import with ~10 audit entries per asset generates ~4,660 import-related audit records immediately. The audit log will be unusable in days with only a 50-record cap and no cursor pagination.

**`updateAsset()` logs full Prisma objects as `oldValue`/`newValue`:**
```typescript
buildAuditLogEntry("ASSET", asset.id, "UPDATE", {
  oldValue: currentAsset,   // full Prisma row including all timestamps
  newValue: asset           // full Prisma row including all timestamps
})
```
This creates large, noisy JSON blobs. For a field change from `status=ACTIVE` to `status=AT_REPAIR`, the diff is buried inside two full object dumps. Should log only the changed fields.

---

## 5. SECURITY REVIEW

### Critical

**No authentication exists:**
```typescript
// src/app/(auth)/login/page.tsx
<Link href="/">Sign In</Link>   // navigates directly to dashboard — no auth
```
No `src/middleware.ts`, no NextAuth `[...nextauth]` route, no session validation on any route. The application is fully open to anyone who can reach port 3000. This is the single biggest production blocker.

**All API endpoints are unauthenticated and unprotected:**
- `POST /api/assets/:id/assign` — anyone can assign any asset
- `POST /api/assets/:id/scrap` — anyone can scrap any asset
- `POST /api/import/commit` — anyone can overwrite the entire database via Excel
- `GET /api/audit-logs` — full audit history is publicly readable

**Raw error messages leak to the client:**
```typescript
// every workflow route handler
return errorResponse("ASSIGN_WORKFLOW_FAILED",
  error instanceof Error ? error.message : "...", 400);
```
Prisma error messages include table names, column names, constraint names, and FK references. These are exposed to the API response when a DB constraint violation occurs (e.g., a unique index violation returns the full Prisma error string).

### High

**No file type validation on import:**
```typescript
if (!(file instanceof File)) { ... }  // only checks instanceof
```
No MIME type check (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), no file extension check. Any file can be uploaded to the import endpoint.

**`Document.storagePath` is a bare string with no validation:**
No path sanitization. If a document storage endpoint is ever built, this field is a path traversal risk.

**No CORS policy configured:**
No `Access-Control-Allow-Origin` headers. In production, the API would accept requests from any origin.

**No rate limiting:**
The import endpoint buffers arbitrary files into memory. Zero rate limiting means one request can exhaust server RAM.

---

## 6. SCALABILITY REVIEW

### Current state (466 assets): acceptable  
### Projected state (5,000+ assets): problematic

**`listAssets()` has no pagination and fetches full object graph:**
```typescript
return db.asset.findMany({
  where,
  include: {
    client: true,
    invoice: true,
    assignments: {
      where: { isActive: true },
      take: 1,
      include: {
        employee: true,
        department: true,
        location: true
      }
    }
  },
  orderBy: { createdAt: "desc" }
  // no take, no skip, no cursor
});
```
For 5,000 assets, this query returns a ~5 MB JSON payload on every page load. At 50,000 (enterprise scale), it would time out.

**`getDashboardSummary()` is uncached and runs 6 queries on every request:**
Marked `force-dynamic` — no cache headers, no ISR. Six DB round-trips on every dashboard page load. Should be cached with a 60-second TTL.

**`listAuditLogs()` has no cursor pagination:**
Only `take: limit ?? 50`. The full audit log is unbrowsable beyond the first 50 records from the API.

**Import is synchronous and blocks the HTTP response:**
A 500-row import runs all row transactions sequentially in the HTTP handler. This blocks the HTTP connection for the entire duration. At 500 rows, this takes seconds. At 5,000 rows, this would exceed any gateway timeout. Should be moved to a background job with a polling status endpoint.

**No connection pool configuration:**
PrismaClient uses default pool settings (10 connections). Under concurrent load, all connections are consumed by long-running sequential import transactions.

---

## 7. DATA INTEGRITY REVIEW

### DB-level violations possible

| Invariant | Enforced By | Gap |
|---|---|---|
| One active assignment per asset | Application code only | No unique partial index in DB — race condition possible |
| `paid_amount <= bill_amount` | Nothing | No CHECK constraint |
| `payment_date >= invoice created_at` | Nothing | No CHECK constraint |
| Asset status matches lifecycle state | Application status gate | Gate is bypassed for import rows |
| Accessories in sync with asset JSONB | Nothing | Two sources of truth, can diverge |
| Hardware specs in sync across tables | Nothing | `assets.cpu` and `asset_specifications.cpu` can diverge |

### Application-level risks

**Import bypasses the status gate:**
`processImportRow()` calls `tx.asset.update({ data: { status: row.status } })` directly — it does not call `ensureAllowedStatus()`. An Excel row with a contradictory status (e.g., `status=ACTIVE` on a `DECOMMISSIONED` asset) will silently overwrite the status, bypassing all workflow rules. This is partly mitigated by `hasManualAssetChanges()` but only for assets that have had post-import manual edits.

**`syncAssignment()` can deactivate assignments silently:**
If an import row has an employee but `isActiveAssignmentStatus(row.status)` returns false (e.g., status=HOLD), `syncAssignment()` sets `existingActiveAssignment.isActive = false` without creating a `ReturnRecord`. The assignment is closed with no return event, no condition, no audit of the return reason.

**`effectiveLapNo` fallback creates non-trackable assets:**
```typescript
const effectiveLapNo = row.lapNo ?? `IMPORT-${context.importRunId.slice(0, 8)}-${row.rowNumber}`;
```
If `lapNo` is missing (which should have been caught by `findMissingRequiredFields`), an asset is created with a synthetic lap_no like `IMPORT-abc12345-7`. This asset is permanently untracked since no physical label matches. The `findMissingRequiredFields` check should have prevented this path, but the fallback existing signals a defensive gap.

---

## 8. MULTI-TENANT READINESS

### Current model
Tenant isolation is implemented via `clientId` FK on `assets` and `employees`. Every asset is tagged to a client during import. The `Client` table has TESSELL, JUPITOR, KINECTIVE, ALTER_DOMAS, AMD_OFFICE, OS_TEAM.

### Gaps

**Application-level filtering only — DB has no RLS:**
`listAssets()` filters by `clientId` when explicitly passed, but the default call returns ALL assets from ALL clients. Any authenticated user (once auth is built) can read all clients' data unless every query explicitly filters by client.

**No user-to-client binding:**
```prisma
model User {
  employeeId  String?   // links to one employee
  // no clientId field
}
```
A user can belong to a client only indirectly via their linked employee. If a user has no `employeeId`, they are effectively a super-admin with access to all client data. The concept of "this user manages only Tessell's laptops" is not expressible in the current schema.

**`getDashboardSummary()` returns unfiltered totals:**
The dashboard shows 466 total assets — this is the combined count of all clients. A Tessell IT admin who logs in will see Jupitor's assets counted in their dashboard totals. Client fleet views are not yet implemented (P1-06 from V1).

**No row-level security (RLS) in PostgreSQL:**
All application queries run through a single DB user with full access to all rows. If Prisma middleware is bypassed or a SQL injection succeeds (unlikely with Prisma but not impossible), all tenants' data is exposed.

### Minimum changes for production multi-tenant:
1. Add `clientId` to `User` model
2. Add a middleware function `withClientScope(userId)` that injects `clientId` into all service queries
3. Add DB-level RLS policies as a secondary enforcement layer

---

## 9. PHASE 2 EMAIL READINESS

### What exists
- `email_logs` table: `QUEUED` / `SENT` / `FAILED` / `SKIPPED` status, `retryCount`, `errorMessage`, `cc` JSONB
- `notifications` table linked to `email_logs`
- `assignment.acknowledgedAt` field for employee acknowledgement flow
- `ENABLE_EMAIL` feature flag documented (not wired to any code)

### What is blocked

| Blocker | Severity |
|---|---|
| Auth not built — no `userId` to write into `EmailLog.userId` | P0 |
| No email service / SMTP layer exists | P0 |
| `employees.email` is NULL for all 410 employees — Excel has no email column | P0 |
| No queue system (BullMQ / pg-boss) | P1 |
| `src/lib/email/` directory referenced in AGENTS.md does not exist | P1 |

### What is ready
Once auth and employee emails exist, the data model can support:
- Assignment notification (employee + coordinator)
- Return confirmation
- Repair dispatch + completion notification
- Warranty expiry alert (requires `assets.purchaseYear` — imported ✅)
- Payment due reminder (requires `invoice.paymentDate` — imported ✅)

**The single most important unlocker for Phase 2 is collecting employee emails.** Without them, all outbound notifications are permanently blocked. Consider adding an `employees.email` bulk-update endpoint so coordinators can import emails without re-running the full Excel import.

---

## 10. ENTERPRISE ITAM MATURITY MATRIX

| Capability | Status | Notes |
|---|---|---|
| Asset lifecycle tracking (full CRUD) | ✅ Working | Assign, Return, Repair, Sell, Scrap |
| Real data imported from Excel | ✅ Working | 466 assets, 410 employees |
| Status normalization (40+ strings) | ✅ Working | Tested, live |
| Audit log (immutable trail) | ✅ Partial | changedBy always null |
| Multi-sheet merge with conflict detection | ✅ Working | 12 sheet types, priority merge |
| Finance / invoice tracking | ✅ Working | Separate invoices table |
| Accessories tracking | ✅ Partial | Dual sources of truth |
| Source chain (FROM field) | ✅ Working | JSONB sourceChain imported |
| Authentication + RBAC | 🚫 Missing | Login is a link |
| Handover workflow | 🚫 Missing | No handover.ts or route |
| HOLD / LOST workflows | 🚫 Missing | No workflow functions |
| Export to Excel | 🚫 Stub | PENDING_IMPLEMENTATION |
| Client fleet isolation | 🚫 Missing | No client-scoped views |
| ZEN (AT_REPAIR) view | 🚫 Missing | No dedicated page |
| Asset search with autocomplete | 🚫 Missing | Basic contains-only search |
| Pagination on all lists | 🚫 Missing | |
| Bulk operations | 🚫 Missing | No bulk status update |
| Email notifications | 🚫 Missing | Phase 2, blocked |
| Warranty expiry alerts | 🚫 Missing | Phase 2, cron blocked |
| Approval workflow (PENDING_CLEARANCE) | 🚫 Stub | Table exists, no logic |
| Physical audit / QR scan | 🚫 Missing | Not in scope yet |
| Asset depreciation / TCO | 🚫 Missing | Not in scope yet |
| SLA tracking on repairs | 🚫 Missing | Not in scope yet |

---

## PRIORITISED ISSUE LIST

---

### P0 — PRODUCTION BLOCKERS (must fix before any real deployment)

#### P0-01 — Authentication is completely absent
**File:** `src/app/(auth)/login/page.tsx` — login button is `<Link href="/">Sign In</Link>`  
**Missing:** `src/middleware.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `NEXTAUTH_SECRET` env  
**Impact:** Every API endpoint and page is publicly accessible. Anyone can call `POST /api/import/commit` and overwrite the entire database.  
**Fix:** Implement NextAuth with at minimum one provider (credentials or SSO). Add `src/middleware.ts` to protect all `/api/*` and `/(dashboard)/*` routes.

#### P0-02 — All API routes return 400 for all errors
**File:** Every `src/app/api/**/route.ts`  
**Evidence:** `return errorResponse("ASSIGN_WORKFLOW_FAILED", ..., 400)` even for WorkflowError (should be 422), asset-not-found (should be 404), and server errors (should be 500).  
**Fix:** Inspect error type in route handlers and return the semantically correct HTTP status code.

#### P0-03 — Raw Prisma errors exposed to clients
**Pattern:** `error instanceof Error ? error.message : "..."` passed directly to `errorResponse`  
**Impact:** Prisma unique constraint violations, FK errors, and timeouts expose internal DB schema to API consumers.  
**Fix:** Catch `Prisma.PrismaClientKnownRequestError` separately and return a sanitized user-facing message; log the full error server-side only.

#### P0-04 — Handover workflow not implemented
**Missing files:** `src/lib/workflows/handover.ts`, `src/app/api/assets/[id]/handover/route.ts`  
**Impact:** The most common ITAM operation (one person returns, another person receives the same laptop in one step) requires two separate API calls with a race condition window between them.  
**Fix:** Build `handoverAssetWorkflow(assetId, { outgoingEmployeeId, incomingEmployeeId, ... })` as a single atomic `db.$transaction`.

#### P0-05 — Export service is a stub
**File:** `src/lib/services/exports.ts` returns `{ status: "PENDING_IMPLEMENTATION" }`  
**Evidence:** Marked ✅ DONE in feature-dependency-map.md  
**Impact:** The Export button in the UI downloads nothing. Finance/reporting use case is blocked.  
**Fix:** Implement Excel export using the `xlsx` package (already a dependency). At minimum: all assets export, filtered by status/client.

#### P0-06 — HOLD and LOST workflows missing
**Missing:** No `holdAsset()`, `releaseHold()`, or `markLost()` functions  
**Impact:** The 11-status lifecycle cannot be completed without these. Assets can be imported in HOLD/LOST state but cannot transition to/from those states via the UI.

#### P0-07 — No unique partial index enforcing one active assignment per asset
**File:** `prisma/schema.prisma` — missing DB constraint  
**Impact:** Two concurrent `POST /api/assets/:id/assign` requests can both succeed, creating two active assignments for one asset — a fundamental ITAM data corruption.  
**Fix:** Add migration to create `UNIQUE INDEX uq_active_assignment ON asset_assignments(asset_id) WHERE is_active = TRUE AND is_deleted = FALSE`.

---

### P1 — PRE-PRODUCTION REQUIREMENTS (before first real users)

#### P1-01 — `parseDateInput()` uses UTC midnight — IST users see day-before dates
**File:** `src/lib/workflows/shared.ts:10`  
**Evidence:** `new Date(\`${value}T00:00:00.000Z\`)` converts "2023-10-15" to midnight UTC, which is Oct 14 in IST  
**Fix:** `new Date(\`${value}T12:00:00.000Z\`)` (noon UTC) or store as `@db.Date` without time component (Prisma already stores `issue_date` as `@db.Date` — the conversion should produce a Date at midnight IST, not UTC).

#### P1-02 — `syncAccessories()` destroys manual accessory state on every re-import
**File:** `src/lib/workflows/import.ts:301-333`  
**Impact:** Any accessory marked MISSING/DAMAGED via the UI is reset to AVAILABLE on next import  
**Fix:** Compare incoming `row.accessories` array with current DB rows before soft-deleting. Only rebuild if the set has changed.

#### P1-03 — `syncAssignment()` closes assignments without creating a ReturnRecord
**File:** `src/lib/workflows/import.ts:476-485`  
**Impact:** When import detects status change away from ACTIVE, it deactivates the assignment silently — no `return_records` row, no condition, no audit of what happened  
**Fix:** When closing an assignment on re-import, either skip the close (leave existing assignment), or create a minimal `ReturnRecord` with `condition=GOOD` and `notes="Closed by import"`.

#### P1-04 — `changedBy` is null on all audit records
**Impact:** The audit trail cannot attribute any action to any user. Makes the audit log legally useless for enterprise compliance.  
**Fix:** Pass user ID through all workflow functions once auth is implemented. `buildAuditLogEntry()` already accepts `changedBy` — it just needs to be provided.

#### P1-05 — `listAuditLogs()` cannot filter by entityId
**File:** `src/lib/services/audit-logs.ts`  
**Impact:** "Show audit history for asset L/1045" is not queryable from the API  
**Fix:** Add `entityId?: string` and `entityType?: AuditEntityType` to `AuditLogFilters` and include them in the `where` clause.

#### P1-06 — No pagination on any list endpoint
**Files:** `src/lib/services/assets.ts`, `src/lib/services/employees.ts`, etc.  
**Impact:** At 5,000 assets, `listAssets()` returns a ~5 MB payload per page load  
**Fix:** Add `cursor`-based pagination (not `skip`/`take` offset — offset is O(n) for PostgreSQL). Return `nextCursor` in `meta`.

#### P1-07 — `ImportRun` stays in RUNNING forever if process crashes
**File:** `src/lib/workflows/import.ts:842-854`  
**Fix:** Add a catch-all at the top level of `commitImportFile` that updates `importRun.status = FAILED` with the error message if any unhandled exception escapes.

#### P1-08 — Hardware spec dual source of truth
**Files:** `prisma/schema.prisma` — `Asset` has `cpu`, `ram`, `hdd`; `AssetSpecification` also has `cpu`, `ram`, `hdd`  
**Fix:** Remove `cpu`, `ram`, `hdd`, `purchaseYear`, `warranty`, `monitorScreen`, `monitorNo` from the `Asset` model. These are all in `AssetSpecification`. Keep them on `Asset` only if there is a documented read-performance reason to denormalise.

#### P1-09 — Accessories dual source of truth
**Files:** `Asset.accessories` (JSONB) vs `AssetAccessory` (table rows)  
**Fix:** Remove `Asset.accessories` JSONB after `AssetAccessory` rows are confirmed as the canonical source. Update `accessoriesSnapshot` on `AssetAssignment` to copy from `AssetAccessory` rows at assignment time (not from `Asset.accessories`).

#### P1-10 — No client-scoped data isolation in list services
**Files:** `src/lib/services/assets.ts`, `src/lib/services/employees.ts`, `src/lib/services/dashboard.ts`  
**Impact:** All services return all clients' data by default  
**Fix:** Once auth is built, inject `currentUser.clientId` into every service call as a mandatory filter for non-admin roles.

#### P1-11 — Import is synchronous — blocks HTTP for duration of import
**File:** `src/lib/workflows/import.ts:833-933`  
**Impact:** A 500-row import blocks the HTTP connection for 5-15 seconds. Gateway timeouts are typically 30s. At 5,000 rows, this will always time out.  
**Fix:** Move import commit to a background job. Return `{ importRunId }` immediately. Let the client poll `GET /api/import/:importRunId/status`.

#### P1-12 — No file size limit on import upload
**Fix:** Check `file.size` at the start of `commitImportFile`. Reject files over 20 MB with a 413 response before calling `file.arrayBuffer()`.

#### P1-13 — Missing tests for all workflows added by Codex
**Evidence:** Only `tests/unit/import/status-map.test.ts` and `tests/unit/import/parser.test.ts` exist  
**Missing:** Tests for `assign`, `return`, `repair`, `disposition` workflows; no API integration tests; no import commit test against a real DB fixture  
**Fix:** Add workflow unit tests using a test DB (separate from dev) with `beforeEach` reset.

---

### P2 — ROADMAP (before general availability)

#### P2-01 — Add DB-level Row-Level Security for multi-tenant isolation
Add PostgreSQL RLS policies on `assets`, `employees`, `asset_assignments` keyed to `client_id`. Set as a second enforcement layer below the application filter.

#### P2-02 — Employee email collection
Add `PATCH /api/employees/bulk-email` endpoint to allow coordinators to import employee emails from a CSV without re-running the full workbook import.

#### P2-03 — Cursor-based pagination on audit log
Replace `take: limit` with keyset pagination (cursor on `createdAt + id`). Expose `nextCursor` in the API response `meta`.

#### P2-04 — Client fleet view pages
Build `/clients/:id/assets` page showing all assets for a specific client with status breakdown. This unblocks the per-client export.

#### P2-05 — ZEN sheet view (AT_REPAIR assets)
Build a dedicated `/zen` or `/repairs/zen` view filtered to `status=AT_REPAIR` showing all laptops currently at repair partners with days elapsed.

#### P2-06 — Approval workflow for PENDING_CLEARANCE
Build the clearance approval flow using the `approval_requests` table (already in schema). When an asset is in `PENDING_CLEARANCE`, an IT Admin approval creates an `ApprovalRequest` and transitions to `READY_DISPATCH` on approval.

#### P2-07 — Depreciate `Asset.cpu/ram/hdd` after AssetSpecification migration
After P1-08 migration, run a data migration to move spec data entirely to `AssetSpecification`, then add a migration to remove spec columns from `assets`.

#### P2-08 — `AuditLog.changedBy` → FK to `users.id`
Once auth is built, add a DB migration to change `changedBy String?` to `userId UUID? FK → users.id`. Add index. Preserve historical `changedBy` string in `notes` for rows that predated auth.

#### P2-09 — Import deduplication by workbook hash
Before committing, compute a SHA-256 of the file buffer. Check `import_runs` for a previous run with the same hash + `status=COMPLETE`. Warn the user before re-importing an identical file.

#### P2-10 — Source chain (`source_chain`) displayed in UI
`assets.sourceChain` is imported and stored as JSONB but never surfaced in any UI page. Add a "Provenance" section to the asset detail page showing the full handoff chain.

#### P2-11 — `SALE` sheet fixed-position parser → header-detection
Migrate the `SALE` sheet parser from positional column indices to the same `detectHeaderRowIndex + buildHeaderIndex` header-detection pattern used by all other sheets. This makes it resilient to column additions.

#### P2-12 — Dashboard API caching
Add Next.js `revalidate: 60` to `getDashboardSummary()` or wrap with `unstable_cache`. The six-query summary does not need to rerun on every single page load.

---

## SUMMARY TABLE

| ID | Title | Priority | Area |
|---|---|---|---|
| P0-01 | Auth completely absent | P0 | Security |
| P0-02 | All errors return 400 | P0 | API |
| P0-03 | Raw Prisma errors exposed | P0 | Security |
| P0-04 | Handover workflow missing | P0 | Workflows |
| P0-05 | Export is a stub | P0 | Features |
| P0-06 | HOLD/LOST workflows missing | P0 | Workflows |
| P0-07 | No unique index on active assignment | P0 | Data integrity |
| P1-01 | IST date shift in parseDateInput | P1 | Data integrity |
| P1-02 | syncAccessories destroys manual state | P1 | Data integrity |
| P1-03 | Assignment closed without ReturnRecord | P1 | Data integrity |
| P1-04 | changedBy always null | P1 | Audit |
| P1-05 | Audit log unfiltered by entityId | P1 | Audit |
| P1-06 | No pagination on any list | P1 | Scalability |
| P1-07 | ImportRun stuck in RUNNING on crash | P1 | Reliability |
| P1-08 | Hardware spec dual source of truth | P1 | Data model |
| P1-09 | Accessories dual source of truth | P1 | Data model |
| P1-10 | No client-scoped data isolation | P1 | Multi-tenant |
| P1-11 | Import blocks HTTP synchronously | P1 | Scalability |
| P1-12 | No file size limit on import | P1 | Security |
| P1-13 | No workflow tests | P1 | Quality |
| P2-01 | DB-level RLS for multi-tenant | P2 | Multi-tenant |
| P2-02 | Employee email collection endpoint | P2 | Phase 2 |
| P2-03 | Cursor pagination on audit log | P2 | Scalability |
| P2-04 | Client fleet view pages | P2 | Features |
| P2-05 | ZEN AT_REPAIR dedicated view | P2 | Features |
| P2-06 | PENDING_CLEARANCE approval flow | P2 | Workflows |
| P2-07 | Migrate spec columns to AssetSpecification | P2 | Data model |
| P2-08 | changedBy → userId FK | P2 | Audit |
| P2-09 | Import dedup by file hash | P2 | Import |
| P2-10 | Source chain displayed in UI | P2 | Features |
| P2-11 | SALE sheet positional parser fix | P2 | Import |
| P2-12 | Dashboard caching | P2 | Performance |

---

## RECOMMENDED BUILD ORDER (next sprint)

```
Week 1 — Security foundation (unlocks everything else)
  P0-01  NextAuth + middleware.ts
  P0-02  HTTP status codes per error type
  P0-03  Sanitize Prisma errors in errorResponse

Week 2 — Missing workflows
  P0-04  Handover workflow (atomic transaction)
  P0-06  HOLD + LOST workflow functions
  P0-07  Add unique partial index migration
  P1-03  Fix syncAssignment closing without ReturnRecord

Week 3 — Data integrity + export
  P0-05  Export implementation (xlsx package)
  P1-01  Fix parseDateInput for IST
  P1-02  Fix syncAccessories manual-state guard
  P1-04  Thread userId through all workflows (requires P0-01)

Week 4 — Scalability
  P1-06  Cursor pagination on assets/employees/audit
  P1-11  Background import (return importRunId, poll for status)
  P1-12  File size limit
  P1-05  Audit log entityId filter
```
