# ITAM Studio — Final Enterprise Architecture & Operational Review
**Date:** 2026-05-08  
**Reviewer:** Principal Architect  
**Scope:** Full codebase review against production deployment criteria  
**Context:** Internal company ITAM tool managing 466 laptops, 5 clients, 90+ locations

---

## What Has Been Built (Confirmed Working)

Before the gap analysis, the following are confirmed implemented and structurally sound:

| Area | Status |
|---|---|
| PostgreSQL 15 + Prisma ORM + Docker | ✅ Running |
| JWT-based auth (NextAuth + bcrypt) | ✅ Implemented |
| Route/API protection via `middleware.ts` | ✅ Implemented |
| RBAC with 6 role codes and permission matrix | ✅ Implemented |
| Multi-client data isolation (clientId scope) | ✅ Implemented |
| Login audit trail (success + failure) | ✅ Implemented |
| Excel import (471 rows, per-row transactions) | ✅ Implemented |
| Status normalization (50+ → 11 canonical values) | ✅ Implemented |
| Manual-change guard (`hasManualAssetChanges`) | ✅ Implemented |
| Assign workflow with status transition guard | ✅ Implemented |
| Return workflow with ReturnRecord creation | ✅ Implemented |
| Handover workflow (atomic: close + ReturnRecord + new assignment) | ✅ Implemented |
| Repair workflow (auto-close assignment, upsert ReturnRecord) | ✅ Implemented |
| HOLD workflow with status validation | ✅ Implemented |
| LOST workflow with assignment closure | ✅ Implemented |
| Sell/Scrap disposition workflows | ✅ Implemented |
| CSV export (7 report types, client-scoped) | ✅ Implemented |
| Audit trail on all mutations | ✅ Implemented |
| Typed error handling (401/403/404/409/422/500) | ✅ Implemented |
| Dashboard with live DB counts, per-client fleet view | ✅ Implemented |

---

## 1. SECURITY REVIEW

### 1.1 Auth & Session

**Sound:**
- JWT strategy via NextAuth is correct for Next.js App Router
- bcrypt password verification with Zod-validated input
- Session carries `roleCode`, `clientId`, `employeeId` for downstream scoping
- `lastLoginAt` updated on each successful login
- Login attempts (success and failure) recorded in audit_logs

**Issues:**

**S-1 (Medium):** `NEXTAUTH_SECRET` is an env var. If undefined, NextAuth falls back to a default or throws at runtime — not at startup. There is no boot-time assertion that this value is set. A misconfigured production deployment would allow JWT forgery until someone notices login is broken.

**S-2 (Low):** Login audit uses `AuditAction.UPDATE` for USER login events. The `AuditAction` enum has no `LOGIN` value. This means login events look identical to profile edits in the audit log. The audit trail cannot be queried to show "all login events" without string-matching the notes field.

**S-3 (Low):** `getServerAuthSession()` makes a DB or Redis call on every protected API request (session lookup per request). For an internal tool this is fine, but there is no session cache. At scale each API call costs one session lookup.

---

### 1.2 RBAC Gaps

**Sound:**
- `requirePermission()` and `requireAnyPermission()` helpers are used consistently in all workflow routes
- `PERMISSIONS` enum is well-defined and covers all data types
- `ROLE_ALIASES` maps legacy role names to canonical codes

**Issues:**

**S-4 (High):** `getAccessScope()` throws `CLIENT_SCOPE_REQUIRED` for any user who is not `SUPER_ADMIN` and has no `clientId`. This means `IT_ADMIN` and `ASSET_MANAGER` roles cannot function without being tied to a single client OR being promoted to `SUPER_ADMIN`. The current seed creates one `admin@itam.local` with no role specified beyond what seed sets. Internal Graphify staff managing all client fleets must use `SUPER_ADMIN` — there is no "internal staff, all clients" role tier below SUPER_ADMIN. This is a design choice but it is not documented and will surprise operators.

**S-5 (Medium):** `MANAGE_EMPLOYEES` permission is defined but not checked in any existing employee write API. The route at `/api/employees` is GET-only in the current inventory, so this is latent. When employee creation/edit routes are added, the permission must be explicitly enforced.

**S-6 (Low):** `hasPermission()` returns `false` for any `roleCode` not in `CANONICAL_ROLE_CODES` (after alias resolution). If a user's role is deleted or renamed in DB and the session token still holds the old code, they lose all access silently. There is no fallback and no error — they just get 403 on every request.

---

### 1.3 Multi-Tenant Isolation

**Sound:**
- `applyClientScopeToPayload()` prevents a client-scoped user from writing to another client's records
- `listAssets()`, `getDashboardSummary()`, `exportAssets()`, and all lifecycle routes enforce `scope.clientId`
- Employee cross-client assignment is explicitly blocked in the assign route

**Issues:**

**S-7 (High):** `listAuditLogs()` in `src/lib/services/audit-logs.ts` applies NO client scope filtering. The `/api/audit-logs` endpoint calls this service directly. A client-scoped `HR_VIEWER` for client A can see audit log entries for client B's assets (employee names, asset IDs, notes, changedBy). This is a privacy leak in the audit trail API.

**S-8 (Medium):** The audit export in `exportAuditLogs()` fetches a hard-capped `take: 1000` of all audit logs first, then filters client-side using `getScopedAuditEntityIds()`. For a client with 200+ assets and months of audit history, the cap means early audit records are silently omitted from the export. The client-scoped user sees an incomplete audit trail and has no indication it is incomplete.

---

### 1.4 API Exposure Risks

**Sound:**
- All non-auth API routes require a valid JWT (middleware enforces this)
- Prisma errors are caught and sanitized in `handleApiError()` — raw connection strings and SQL do not reach the client
- `P2002`, `P2025`, `P2003` Prisma codes return clean messages

**Issues:**

**S-9 (Medium):** The `import/preview` route (`POST /api/import/preview`) only requires `RUN_IMPORTS` permission — correct. However, the preview does `parseWorkbookBuffer(buffer, file.name)` which runs the full parser in memory with no file size limit. A 100MB file would be buffered entirely before any validation. If an authenticated user submits a large file repeatedly, they can exhaust Node.js heap memory.

**S-10 (Low):** No MIME type validation on uploaded import files. The check is `file instanceof File`. A non-xlsx file (e.g., a 50MB PDF or ZIP) will be read into memory and passed to the Excel parser, which will throw a parse error — but only after buffering the entire payload.

---

### 1.5 Import Abuse Risks

**Sound:**
- Import requires authenticated session with `RUN_IMPORTS` permission
- `hasManualAssetChanges()` protects manual edits from being overwritten
- Per-row transaction isolation prevents partial-corrupt imports

**Issues:**

**S-11 (Medium):** No workbook hash deduplication. The same Excel file can be committed 10 times, creating 10 `ImportRun` records and re-processing all 471 rows each time. Because `hasManualAssetChanges()` uses the last audit entry as the guard, and the last audit entry after import IS an import entry, a repeated import will overwrite all previous import data. If run twice, the second import's data wins unconditionally for all assets untouched by a human.

**S-12 (Low):** `syncAccessories()` hard-deletes (soft-deletes) ALL existing accessories before recreating from the import row. This means any manually added or edited accessories are lost on every re-import, even if the file hasn't changed. This is a data destruction path accessible to any user with `RUN_IMPORTS`.

---

### 1.6 Export Abuse Risks

**Sound:**
- Export checks per-report permission before executing
- Client scope is applied to all export queries
- `no-store` cache-control header prevents browser caching of exports

**Issues:**

**S-13 (Low):** No rate limiting on the export endpoint. An `ASSET_MANAGER` could trigger repeated exports in rapid succession, each pulling all assets + joins in a single query. For the current 466-asset fleet this is trivial. At 5000+ assets with full includes this could become a load issue.

---

### 1.7 Audit Log Integrity

**Sound:**
- `AuditLog` has no `isDeleted` field — records cannot be soft-deleted through the normal service layer
- All workflow mutations create audit entries within the same `db.$transaction()` — audit and data commit atomically
- `buildAuditLogEntry()` is the single factory for all audit entries — consistent format

**Issues:**

**S-14 (Medium):** `AuditLog` has an `updatedAt` field and Prisma's `@updatedAt` directive on it. This means any code that calls `db.auditLog.update()` could silently mutate an audit record. There is no service-level guard preventing updates to audit rows. Audit logs should be append-only. The `updatedAt` column should be removed from the schema or the model should have no update service method.

**S-15 (Low):** `changedBy` in audit logs stores the user's UUID string. If a user is deleted or their ID changes, the audit trail loses traceability. Storing the user's email or name as a denormalized string alongside the ID would make historical audit entries human-readable without a join.

---

## 2. DATA INTEGRITY REVIEW

### 2.1 Assignment Consistency

**Sound:**
- `assignAssetWorkflow` checks for existing active assignment before creating a new one
- All assignment creation/closure happens inside `db.$transaction()`
- `ensureAllowedStatus` prevents assigning assets in invalid states

**Issues:**

**D-1 (Critical):** The schema has `@@index([assetId, isActive])` on `AssetAssignment` — this is a regular non-unique index. There is NO unique partial index enforcing "only one active assignment per asset" at the database level. Two simultaneous POST requests to `/api/assets/[id]/assign` can both pass the application-level check (`asset.assignments.length > 0`) before either transaction commits, resulting in two active assignments for the same asset. This is a race condition that cannot be prevented at the application layer alone.

**Fix:** Add to `prisma/schema.prisma`:
```
@@unique([assetId], map: "uq_asset_assignments_active_asset", filter: [isActive: true])
```
Or in raw migration SQL:
```sql
CREATE UNIQUE INDEX uq_asset_active_assignment ON asset_assignments(asset_id) WHERE is_active = true AND is_deleted = false;
```
This is the single highest-priority schema fix.

---

### 2.2 Workflow Consistency

**Sound:**
- `returnAssetWorkflow`: closes assignment, creates ReturnRecord, updates asset status — all atomic ✅
- `handoverAssetWorkflow`: closes old assignment, creates ReturnRecord, creates new assignment, updates asset, creates document — all atomic ✅
- `sendAssetToRepairWorkflow`: closes active assignment if exists, upserts ReturnRecord, creates RepairJob — all atomic ✅
- `holdAssetWorkflow` and `markAssetLostWorkflow`: all atomic ✅

**Issues:**

**D-2 (High):** `returnAssetWorkflow` does NOT call `ensureAllowedStatus()`. It finds the active assignment and proceeds without checking whether the asset is in a valid state for return. A `HOLD` asset with an active assignment (which can happen — see D-3), a `REPAIR_PENDING` asset, or even a `LOST` asset (if assignment was somehow left active) can be processed by the return workflow. Asset status after return is determined by condition alone (`nextStatus = GOOD → READY_DISPATCH`, `DAMAGED → REPAIR_PENDING`) without regard to the asset's current status.

**D-3 (High):** `holdAssetWorkflow` permits placing an `ACTIVE` or `CLIENT_ASSIGNED` asset on HOLD **without closing the active assignment**. The code checks if an active assignment exists and the asset is NOT in ACTIVE/CLIENT_ASSIGNED status, then throws. But if the asset IS ACTIVE/CLIENT_ASSIGNED, it proceeds and sets status to HOLD — leaving the active assignment open. This creates an inconsistent state: asset is HOLD but has an active assignment record.

**D-4 (Medium):** `markAssetLostWorkflow` closes the active assignment (sets isActive: false) but does NOT create a `ReturnRecord`. For the return workflow to have full traceability, every assignment closure should have a corresponding ReturnRecord. The lost workflow leaves an assignment with no corresponding return entry, making the assignment history incomplete.

**D-5 (Medium):** `syncAssignment()` in `import.ts` (line 486–495): when a row has no employeeId or is not an active status, it closes any existing active assignment by setting `isActive: false` — without creating a ReturnRecord. Import-driven assignment closure has no return paper trail.

---

### 2.3 Transaction Safety

**Sound:**
- All 7 workflow functions use `db.$transaction()`
- `auditLog.createMany()` is inside the same transaction in handover
- Per-row import transactions mean a single bad row doesn't roll back the whole workbook

**Issues:**

**D-6 (Medium):** `commitImportFile()` creates the `ImportRun` record (with `status: RUNNING`) BEFORE the row loop, but the `importRun.id` is used as context inside each row transaction. If the Node.js process crashes mid-import, the `ImportRun` remains in `RUNNING` status forever. There is no cleanup mechanism for stale RUNNING runs. On restart, the import page will show an eternally RUNNING job with no way to reset it through the UI.

**D-7 (Low):** In-memory caches (`departmentCache`, `locationCache`, `vendorCache`) in `commitImportFile()` are shared across all row transactions. Cache hits skip the `upsert` query. If a department is created in row 5 and deleted externally before row 200 processes, row 200's cached department ID would reference a deleted record. This is theoretical given the internal-only user base but is structurally unsound.

---

### 2.4 Orphan Records

**Issues:**

**D-8 (Low):** `Document` model has all FK columns optional (`assetId?`, `assignmentId?`, etc.). Prisma does not enforce "at least one FK must be set." A document record could be created with all null FKs and `storagePath: "virtual://..."` — an orphaned document with no parent entity. The handover workflow creates documents with `storagePath: virtual://handover/...` which is fine for a virtual document, but there is no application-level check that at least one FK is populated.

**D-9 (Low):** `ApprovalRequest` and `Notification` models are schema-complete but have no service or workflow layer yet. They are orphaned infrastructure. If code elsewhere creates approval records (e.g., future clearance flow), there is no handler to process or expire them.

---

### 2.5 Soft-Delete Consistency

**Sound:**
- All mutable entities have `isDeleted Boolean @default(false)`
- Most query `where` clauses include `isDeleted: false`

**Issues:**

**D-10 (Low):** `returnAssetWorkflow` queries for the active assignment without `isDeleted: false`:
```typescript
const activeAssignment = await tx.assetAssignment.findFirst({
  where: { assetId, isActive: true }  // missing isDeleted: false
});
```
A soft-deleted assignment that was somehow left with `isActive: true` would match this query and be used as the return target. All other workflow queries include this guard; the return workflow is the only exception.

**D-11 (Low):** `AuditLog` has `updatedAt @updatedAt` (see S-14). While there is no update service currently, the Prisma model allows `db.auditLog.update()` to succeed, which would silently modify an audit record and trigger an `updatedAt` timestamp change.

---

### 2.6 Import Duplication Risk

**D-12 (Medium):** The same workbook imported twice in succession will re-process all rows. After the first import, every asset's latest audit entry starts with `[IMPORT]`. The `hasManualAssetChanges()` guard returns `false` for all of them. The second import overwrites all asset data including status, clientId, and accessories — effectively "resetting" any in-app changes made since the first import. This is dangerous if operators manually fix data and then re-import the original file.

---

## 3. SCALABILITY REVIEW

### 3.1 Pagination

**Issues:**

**SC-1 (High):** `listAssets()` in `services/assets.ts` returns all assets with full includes (`client`, `invoice`, `active assignment + employee + department + location`) in a single query. With 466 assets this response is ~500KB of JSON. At 2000+ assets this query will be slow and the response large enough to cause client-side rendering lag.

**SC-2 (Medium):** `getAssetById()` includes ALL assignments (not filtered to active), ALL repairs, ALL returns, ALL dispositions, ALL documents — no `take` limit on any of these. A laptop that has been assigned/returned 20 times will return 20 assignments + 20 return records + N repairs in one query.

**SC-3 (Low):** `listAuditLogs()` defaults to `take: 50`. This is acceptable but the cap is enforced at the service layer, not with cursor pagination. Skipping to page 2 requires a full re-query with offset (not implemented). The audit page has no next-page capability.

---

### 3.2 Query Optimization

**Sound:**
- `idx_assets_client_status` composite index covers the main dashboard query path
- `idx_audit_logs_created DESC` covers the ordered audit trail
- `idx_asset_assignments_asset_active` covers the "find active assignment for asset" query

**Issues:**

**SC-4 (Medium):** The `listAssets()` search path uses:
```typescript
assignments: { some: { isActive: true, employee: { name: { contains: query, mode: "insensitive" } } } }
```
This is a correlated `EXISTS` subquery with a case-insensitive `LIKE` on employee name. There is no index on `employees.name`. As the employee count grows (410 now, thousands later), this will become a table scan on every search keystroke.

**SC-5 (Medium):** `getScopedAuditEntityIds()` for the audit export runs 8 parallel `findMany` queries (assets, employees, assignments, repairs, returns, dispositions, invoices, documents), all returning only IDs. Then it fetches 1000 audit logs and filters in JavaScript. This is two-pass post-filtering — the DB is not doing the filtering work. A proper approach would use a single query with `entityId IN (subquery)`, but Prisma doesn't support this directly. The current approach is correct for small datasets and tolerable for this deployment size.

---

### 3.3 N+1 Query Risk

**Sound:**
- `listAssets()` uses `include` to eager-load related entities — no N+1 ✅
- `getDashboardSummary()` uses `Promise.all` with aggregate queries — no N+1 ✅
- Export functions all use single `findMany` with `include` — no N+1 ✅

**Issues:**

**SC-6 (Low):** In `commitImportFile()`, each of the 471 rows calls `processImportRow()` which runs a `db.$transaction()` containing 6–12 individual Prisma queries (find asset, find assignment, find invoice, find repair, upsert employee, etc.). For 471 rows this is roughly 3,000–5,000 individual DB round-trips in serial. For larger workbooks (2000+ rows) this will take minutes and may exhaust the Prisma connection pool.

---

### 3.4 Import Scalability

**Issues:**

**SC-7 (High):** `commitImportFile()` is a synchronous HTTP handler. The request stays open while all 471 rows are processed serially. For a 471-row workbook on a fast machine this takes 10–30 seconds. For a 2000-row workbook it would exceed Next.js's default 60s function timeout. The commit endpoint has no progress reporting and no timeout guard.

**SC-8 (Medium):** `Buffer.from(await file.arrayBuffer())` loads the entire uploaded file into Node.js memory. The same buffer is created twice: once for `previewImportFile` and once for `commitImportFile`. For a 20MB Excel workbook this allocates 40MB of heap just for buffering, before any parsing begins.

**SC-9 (Low):** No file size limit is enforced before buffering. The `formData.get("file")` check only validates that a file field exists. A user could upload a 200MB file and cause Node.js to OOM.

---

### 3.5 CSV Export Scalability

**Issues:**

**SC-10 (Medium):** All export functions build the entire CSV as a string in memory (`buildCsv()` accumulates all rows into an array then joins). For an assets export at 5000+ records with all fields this is a large in-memory string before the response is sent. There is no streaming. For the current 466-asset fleet this is fine (response is <100KB).

**SC-11 (Low):** `exportAuditLogs()` hard-caps at `take: 1000` with no warning to the user that the export is incomplete. A client scoped user with 200 assets and 12 months of history could have 50,000 audit entries — the export silently shows only the most recent 1000.

---

### 3.6 Docker Deployment Readiness

**Sound:**
- PostgreSQL container with named volume for persistence ✅
- DB healthcheck in docker-compose ✅
- `restart: unless-stopped` on the DB container ✅
- `.env.example` documents all required environment variables ✅

**Issues:**

**SC-12 (High):** There is no Dockerfile for the Next.js application. The DB is containerized, but the app itself runs via `npm run dev` or `npm run start` directly on the host. This means there is no container image for the application, no reproducible deployment environment, and no way to deploy via Docker Compose as a self-contained stack.

**SC-13 (Medium):** No memory or CPU limits on the PostgreSQL container. An import of a very large workbook that spawns thousands of transactions could spike DB CPU and cause the container to consume unbounded host resources.

**SC-14 (Low):** `docker-compose.yml` exposes PostgreSQL on port 55432 of the host (not 5432) to avoid conflicts. This is a developer convenience but in a production deployment the DB port should not be host-bound at all — only the app container should reach the DB via the internal Docker network.

---

## 4. OPERATIONAL READINESS REVIEW

### 4.1 Backup Strategy

**Issues:**

**OP-1 (High):** There is no documented or automated backup procedure for the PostgreSQL database. The data lives in a named Docker volume (`itam_postgres_data`). If the volume is deleted (e.g., `docker compose down -v` or host disk replacement), all data is lost. The source Excel files in `source-data/` can re-seed the asset data but NOT the operational mutations (assignments, repairs, returns, handovers, dispositions, user accounts).

**OP-2 (Medium):** No `pg_dump` script exists. A minimal backup script (cron + `docker exec itam-postgres pg_dump ...`) is not provided in `docs/` or `scripts/`. Operators have no recovery path without custom work.

---

### 4.2 Logging Strategy

**Sound:**
- `logServerError()` in `api-response.ts` uses `console.error` with structured JSON payload ✅
- Auth events (login success/failure) are written to audit_logs ✅

**Issues:**

**OP-3 (Medium):** Application logs go to stdout only via `console.error/log`. There is no log aggregation, rotation, or persistence. On a bare Node.js process, logs are lost on restart. In a Docker environment, `docker logs` captures them but with no rotation they grow unbounded.

**OP-4 (Low):** No structured logging library. `console.error("[API_ERROR]", { ... })` produces mixed-format output. In production, a structured JSON logger (pino is the standard for Next.js) would make logs parseable by log aggregators (Datadog, Loki, CloudWatch).

**OP-5 (Low):** Login events are written to `audit_logs` with `AuditAction.UPDATE` (see S-2). Security-relevant login events are not distinguishable from data update events without parsing the `notes` string.

---

### 4.3 Health Checks

**Issues:**

**OP-6 (High):** There is no `/api/health` or `/api/ready` endpoint. The application has no way to report its own health to a load balancer, Docker healthcheck, or uptime monitor. The only health check in the system is the PostgreSQL `pg_isready` check — which tells you the DB is running but nothing about the application layer, Prisma connectivity, or pending migrations.

---

### 4.4 Monitoring Readiness

**Issues:**

**OP-7 (Medium):** No monitoring instrumentation exists. Failed import runs are written to `import_runs.errors` but there is no alert when an import fails. An operator would only discover a failed import by checking the import history page.

**OP-8 (Low):** Slow queries are not logged or tracked. Prisma supports `log: ["query", "slow"]` in the client constructor. The current `db.ts` does not enable query logging. Long-running export or import queries are invisible.

---

### 4.5 Environment Management

**Sound:**
- `.env.example` documents `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `POSTGRES_*` vars ✅
- Docker-compose reads from `.env` with sensible defaults ✅

**Issues:**

**OP-9 (High):** No boot-time validation of required environment variables. If `NEXTAUTH_SECRET` is missing, NextAuth may silently use an insecure fallback. If `DATABASE_URL` is malformed, the first DB query fails at runtime — not at startup. A simple startup check (e.g., in `db.ts` or a startup script) should assert all required vars are present.

**OP-10 (Low):** `NEXTAUTH_URL` must be set correctly for callback URLs in production. In development it defaults to `http://localhost:3000`. If not overridden in production, post-login redirects will point to localhost, breaking the auth flow.

---

### 4.6 Migration Handling

**Sound:**
- Two migrations exist and schema matches code ✅
- `prisma migrate deploy` is the correct production command ✅

**Issues:**

**OP-11 (Medium):** No process documentation for running migrations before deploying a new app version. If the app is updated before `prisma migrate deploy` runs, Prisma will throw a schema drift error on the first DB call. There is no migration pre-check in the startup path.

**OP-12 (Low):** Migration files are committed to the repo (correct practice). However, there is no CI step that validates the migration history is in sync with the schema. An agent that modifies `schema.prisma` without generating a migration would cause silent schema drift detectable only at deployment time.

---

### 4.7 Admin Recovery Path

**Sound:**
- `prisma/seed.ts` creates `admin@itam.local` for initial access ✅

**Issues:**

**OP-13 (High):** There is no admin password reset mechanism. If the admin password is forgotten, the only recovery path is a direct DB write:
```sql
UPDATE users SET password_hash = '<bcrypt_hash>' WHERE email = 'admin@itam.local';
```
This requires direct PostgreSQL access. For an internal tool with a small ops team this is acceptable but must be documented.

**OP-14 (Low):** The seed creates an admin user but does not document what password it uses. The `.env.example` has no `ADMIN_PASSWORD` or `SEED_ADMIN_PASSWORD` variable. Operators must read `prisma/seed.ts` to find the default, which is a setup friction point.

---

## 5. WORKFLOW COMPLETENESS

Tracing the full asset lifecycle:

```
IMPORT → INVENTORY → ASSIGN → HANDOVER → RETURN → REPAIR → HOLD/LOST → DISPOSITION → EXPORT → AUDIT
```

| Step | Implementation | Status |
|---|---|---|
| **Import** | `commitImportFile()` → multi-sheet parse, per-row transaction, audit trace | ✅ Complete |
| **Inventory** | Asset created with `READY_DISPATCH` or normalized status | ✅ Complete |
| **Assign** | `assignAssetWorkflow()` → status guard, assignment create, asset → ACTIVE | ✅ Complete |
| **Handover** | `handoverAssetWorkflow()` → atomic: ReturnRecord + close + new assignment | ✅ Complete |
| **Return** | `returnAssetWorkflow()` → ReturnRecord, assignment close, status by condition | ✅ Complete with gap (D-2) |
| **Repair** | `sendAssetToRepairWorkflow()` + `updateRepairJobWorkflow()` → full lifecycle | ✅ Complete |
| **HOLD** | `holdAssetWorkflow()` → status guard, status note | ✅ Complete with gap (D-3) |
| **LOST** | `markAssetLostWorkflow()` → assignment close, no ReturnRecord | ✅ Mostly complete (D-4) |
| **Disposition** | `sellAssetWorkflow()` + `scrapAssetWorkflow()` | ✅ Complete |
| **Export** | 7 CSV report types, client-scoped, auth-gated | ✅ Complete with scalability gap |
| **Audit** | All mutations audited atomically, `changedBy` = user.id | ✅ Complete |

**Overall:** The full lifecycle is operational. No workflow is completely missing. The gaps are in edge-case handling (race conditions, status inconsistencies, incomplete audit trail for LOST/import closures) — not missing core functions.

**One missing workflow noted:** `PENDING_CLEARANCE` is a valid `AssetStatus` enum value. There is no workflow to transition an asset INTO `PENDING_CLEARANCE`, and no `ApprovalRequest` service to process clearance approvals. This status exists in the schema but has no operational path. Assets can be assigned from `PENDING_CLEARANCE` (allowed in `assignAssetWorkflow`) but cannot be placed into it programmatically.

---

## 6. REMAINING GAPS

### P0 — Production Blockers
*Must be fixed before any external or multi-user deployment*

| ID | Area | Issue | Fix |
|---|---|---|---|
| **P0-01** | Data Integrity | No unique partial DB index on active assignment — race condition allows double assignment | Add `CREATE UNIQUE INDEX ON asset_assignments(asset_id) WHERE is_active = true AND is_deleted = false` via Prisma migration |
| **P0-02** | Security | `listAuditLogs()` returns all audit logs with no client scope — privacy leak for client-scoped users | Add `scope` parameter to `listAuditLogs()` and filter by clientId-scoped entity IDs |
| **P0-03** | Security | `NEXTAUTH_SECRET` not validated at startup | Add boot-time env assertion |
| **P0-04** | Operational | No `/api/health` endpoint | Add minimal health route that pings Prisma |
| **P0-05** | Data Integrity | `holdAssetWorkflow` sets HOLD on assigned assets without closing the active assignment | Add assignment closure logic before status update, or restrict HOLD to unassigned assets |
| **P0-06** | Security | No file size limit on import upload | Add request size check before `arrayBuffer()` call |
| **P0-07** | Operational | No app Dockerfile — application cannot be containerized for deployment | Create `Dockerfile` for the Next.js app |

---

### P1 — Operational Improvements
*Should be fixed before sustained production use*

| ID | Area | Issue | Fix |
|---|---|---|---|
| **P1-01** | Data Integrity | `parseDateInput()` uses UTC midnight — IST users see dates shifted one day back | Change to `new Date(\`${value}T00:00:00.000+05:30\`)` or parse with a timezone-aware library |
| **P1-02** | Data Integrity | `returnAssetWorkflow` missing `ensureAllowedStatus` — HOLD/LOST assets can be "returned" | Add status guard allowing only ACTIVE/CLIENT_ASSIGNED/AT_REPAIR before return |
| **P1-03** | Data Integrity | `markAssetLostWorkflow` closes assignment without ReturnRecord | Create ReturnRecord for LOST closure to maintain complete assignment history |
| **P1-04** | Data Integrity | Import-driven assignment closure (`syncAssignment`) creates no ReturnRecord | Create a ReturnRecord when import deactivates an assignment |
| **P1-05** | Data Integrity | Re-importing same workbook overwrites all assets (hasManualAssetChanges returns false after import) | Add workbook SHA256 hash to ImportRun and skip if identical hash exists |
| **P1-06** | Scalability | `listAssets()` has no pagination — full table returned | Add `take`/`cursor` pagination parameters |
| **P1-07** | Scalability | Import commit is a blocking synchronous HTTP call — times out for large workbooks | Add file-size-based timeout guard; document the limit; consider streaming progress |
| **P1-08** | Scalability | `getAssetById()` loads all lifecycle records with no limit | Add `take: 10` or `orderBy: { createdAt: 'desc' }` with limit on nested includes |
| **P1-09** | Audit | Audit export hard-capped at 1000 records with no warning | Remove cap or add pagination; add `X-Export-Truncated: true` header when cap is hit |
| **P1-10** | Operational | No backup documentation or script | Add `scripts/backup.sh` and document in `docs/OPS_RUNBOOK.md` |
| **P1-11** | Operational | Stale RUNNING import runs have no cleanup mechanism | Add a cron or UI button to reset RUNNING runs older than 30 minutes to FAILED |
| **P1-12** | Data Integrity | `returnAssetWorkflow` missing `isDeleted: false` on active assignment query | Add `isDeleted: false` to the `findFirst` where clause |
| **P1-13** | Audit | `AuditLog` has `updatedAt @updatedAt` — audit rows can be mutated | Remove `updatedAt` from `AuditLog` model and drop the column in a migration |

---

### P2 — Future Roadmap
*Recommended before scaling to multi-team or high-volume use*

| ID | Area | Issue |
|---|---|---|
| **P2-01** | Scalability | No streaming CSV export — all data buffered in memory before response |
| **P2-02** | Operational | No structured logging (pino/winston) — logs not parseable by aggregators |
| **P2-03** | Operational | No migration pre-check in startup path — schema drift only detected at runtime |
| **P2-04** | Operational | No admin password reset flow — requires direct DB access to recover |
| **P2-05** | Security | No rate limiting on export or import endpoints |
| **P2-06** | Data Integrity | `Employee` has no unique constraint on (name, clientId) — name-based dedup can create duplicate records on repeated imports |
| **P2-07** | Data Integrity | `Document.storagePath` uses `virtual://` prefix — no real file storage; future upload feature has no storage backend |
| **P2-08** | Workflow | `PENDING_CLEARANCE` status has no workflow to enter or exit it — dead enum value |
| **P2-09** | Workflow | `ApprovalRequest` model is schema-complete but has no service, API, or UI |
| **P2-10** | Auth | `IT_ADMIN`/`ASSET_MANAGER` roles cannot manage all clients without being `SUPER_ADMIN` — no "internal staff, cross-client" role tier |
| **P2-11** | Monitoring | No alerting on failed import runs or error rate spikes |
| **P2-12** | Security | Audit login events use `AuditAction.UPDATE` — login events not queryable without string-match |

---

## 7. RECOMMENDED NEXT IMPLEMENTATION ORDER

### What to Build Immediately (Week 1)
These are blockers for any multi-user or external-facing deployment:

1. **P0-01 — Unique partial index** (`prisma/schema.prisma` + migration)  
   One migration file, zero code changes. Eliminates the only critical race condition.

2. **P0-02 — Audit log client scoping** (`src/lib/services/audit-logs.ts`)  
   Add `scope?: AccessScope` parameter and apply clientId-based entityId filtering. Thread scope through the `/api/audit-logs` route.

3. **P0-04 — Health endpoint** (`src/app/api/health/route.ts`)  
   10 lines. `db.$queryRaw\`SELECT 1\`` + return 200/503. Enables Docker healthcheck for the app container.

4. **P0-05 — HOLD workflow assignment gap** (`src/lib/workflows/status.ts`)  
   Add a check: if asset has active assignment when HOLD is requested, either close the assignment first or throw a clear error requiring return before hold.

5. **P0-06 — Import file size limit** (`src/app/api/import/commit/route.ts` + `preview/route.ts`)  
   Check `file.size` before `arrayBuffer()`. Reject files over a documented limit (e.g., 25MB).

6. **P0-03 — Env validation** (new `src/lib/env.ts` startup check)  
   Assert `NEXTAUTH_SECRET`, `DATABASE_URL`, `NEXTAUTH_URL` are non-empty at module load time.

---

### What to Build Next (Week 2)
Data integrity and operational hardening:

7. **P1-01 — Date parsing IST fix** (`src/lib/workflows/shared.ts` — one line)
8. **P1-02 — Return workflow status guard** (`src/lib/workflows/return.ts`)
9. **P1-03 — LOST workflow ReturnRecord** (`src/lib/workflows/status.ts`)
10. **P1-11 — Stale import run cleanup** (UI button or admin API endpoint)
11. **P1-12 — Missing `isDeleted: false`** in return workflow query
12. **P1-13 — Remove `updatedAt` from AuditLog** (migration + schema)
13. **P0-07 — App Dockerfile** (enables proper production deployment)
14. **P1-10 — Backup script** (`scripts/backup.sh` + `docs/OPS_RUNBOOK.md`)

---

### What to Build After Stability Is Confirmed (Week 3–4)
Scalability and quality:

15. **P1-06 — Pagination on `listAssets()`** (cursor-based, not offset)
16. **P1-05 — Workbook hash dedup** (SHA256 of file bytes stored on ImportRun)
17. **P1-08 — Asset detail query optimization** (limit nested lifecycle includes)
18. **P1-09 — Audit export pagination** (remove hard cap, add cursor or chunked export)
19. **P1-07 — Import timeout documentation** (add file size guidance to UI)

---

### What NOT to Build Yet

- **DB-level Row Level Security (RLS):** The application-level `clientId` scoping is working. RLS adds significant operational complexity (connection pooling issues, migration complexity) for marginal security gain at this scale. Do not add until the fleet exceeds 5,000+ assets and multi-team access is required.
- **Email notification system:** Schema is ready. The operational gaps above are higher priority. Implement email after P0 and P1 items are resolved.
- **`ApprovalRequest` workflow:** Clearance approval is a nice-to-have. None of the current clients have requested this flow. Do not build until there is a clear operational requirement.
- **Streaming CSV export:** Current data size makes this unnecessary. Revisit if export response time exceeds 10 seconds.
- **Redis session caching:** NextAuth JWT strategy does not require Redis. Do not add Redis until session lookup latency is measured and shown to be a bottleneck.

---

### What Must Be Hardened Before Any External Deployment

| Item | Reason |
|---|---|
| P0-01: Unique index | Double assignment is a data corruption bug, not a UX issue |
| P0-02: Audit log scoping | Privacy violation — clients see each other's audit entries |
| P0-03: Env validation | Misconfigured production JWT is a security hole |
| P0-05: HOLD consistency | HOLD + active assignment = corrupted asset state |
| P1-13: AuditLog immutability | Audit integrity is a compliance requirement |
| P1-10: Backup script | No backup = no recovery from data loss |
| P0-07: App Dockerfile | Required for reproducible deployment |
| P0-04: Health endpoint | Required for any load balancer or container orchestrator |

---

## Summary Assessment

**The system is operationally functional for internal pilot use by a small, trusted team with direct DB access available.**

The full asset lifecycle is implemented and audited. Auth, RBAC, and multi-client scoping are structurally sound. The import pipeline is battle-tested against real data. The workflow layer is transactionally safe.

**The system is NOT ready for multi-team, client-accessible, or unattended production deployment** because:
1. The unique partial index is missing (D-1) — double assignment is possible under concurrent load
2. Audit logs are not client-scoped (S-7) — privacy boundary is broken
3. There is no application Dockerfile, health endpoint, or backup procedure
4. The HOLD workflow leaves assignment state inconsistent

All 7 P0 items are fixable in 1–2 weeks of focused work without touching the UI, schema business logic, or the import pipeline. After that, the system can support a controlled production rollout.
