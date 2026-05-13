# CURRENT STATE INVENTORY — ITAM Studio

**Date:** 2026-05-08  
**Scope:** Post-Codex & UI Polish Review

---

## 1. Folder Structure

### Root Folders & Purpose

- **`.next/`**: Next.js build output.
- **`components/`**: Shared React UI components (`shadcn/ui`, layout, forms).
- **`db/`**: Database environment documentation and helpers.
- **`docs/`**: Human-readable product, system, and architectural documentation.
- **`graphify/`**: Agent shared memory layer containing architectural maps (entities, workflows, etc.).
- **`node_modules/`**: Project dependencies.
- **`prisma/`**: Database schema, migrations, and seed scripts.
- **`scripts/`**: Utility scripts (e.g., fallback seed runner).
- **`source-data/`**: Original, immutable Excel files used as the source of truth.
- **`src/`**: Application source code (Next.js App Router).
- **`tests/`**: Unit and integration test suites.

### Key Files in Root

- `AGENTS.md`: Mandatory collaboration rules for AI agents.
- `package.json`: Dependencies and NPM scripts.
- `docker-compose.yml`: Local PostgreSQL container configuration.
- `.env.example`: Template for required environment variables.
- `tailwind.config.ts` & `components.json`: Styling configuration.

---

## 2. Application Stack

- **Next.js version:** `^14.2.30` (App Router)
- **React version:** `^18.3.1`
- **TypeScript usage:** `^5.8.3` (Strict mode)
- **Prisma version:** `^6.8.2`
- **Database type:** PostgreSQL 15 (Dockerized)
- **Docker setup:** Yes, via `docker-compose.yml` (`postgres:15-alpine` on port 55432).
- **Styling/UI libraries:** Tailwind CSS (`^3.4.17`), `shadcn/ui` (Radix UI components), `lucide-react`.
- **Auth library:** *None implemented* (NextAuth secret exists in env, but no package or implementation exists).

---

## 3. Existing Pages/Routes (`src/app`)

| Route Path | File Location | Purpose | Data Source |
|---|---|---|---|
| `/login` | `(auth)/login/page.tsx` | Login screen | Static link (no auth) |
| `/` | `(dashboard)/page.tsx` | Dashboard summary | API Data |
| `/assets` | `(dashboard)/assets/page.tsx` | Asset inventory list | API Data |
| `/assets/new` | `(dashboard)/assets/new/page.tsx` | Add new asset | API Data |
| `/assets/[id]` | `(dashboard)/assets/[id]/page.tsx` | Asset detail view | API Data |
| `/assets/[id]/edit` | `(dashboard)/assets/[id]/edit/page.tsx` | Edit asset form | API Data |
| `/audit` | `(dashboard)/audit/page.tsx` | Full audit trail | API Data |
| `/dispositions` | `(dashboard)/dispositions/page.tsx` | Sale and scrap lists | API Data |
| `/employees` | `(dashboard)/employees/page.tsx` | Employee directory | API Data |
| `/import` | `(dashboard)/import/page.tsx` | Excel import UI | API Data |
| `/invoices` | `(dashboard)/invoices/page.tsx` | Financial/Invoice view | API Data |
| `/repairs` | `(dashboard)/repairs/page.tsx` | Repair jobs tracking | API Data |
| `/reports` | `(dashboard)/reports/page.tsx` | Data export generation | Stub Data |
| `/settings` | `(dashboard)/settings/page.tsx` | Admin settings | Static |
| `/settings/email-templates` | `(dashboard)/settings/email-templates/page.tsx`| Email config (Phase 2)| Static mockup |
| `/workflows/assign` | `(dashboard)/workflows/assign/page.tsx` | Assign workflow UI | API Data |
| `/workflows/return` | `(dashboard)/workflows/return/page.tsx` | Return workflow UI | API Data |
| `/workflows/handover` | `(dashboard)/workflows/handover/page.tsx` | Handover workflow UI | UI Skeleton Only |

---

## 4. Existing API Routes (`src/app/api`)

| Endpoint | File Location | Method | Prisma Model | Current Status |
|---|---|---|---|---|
| `/api/assets` | `assets/route.ts` | GET, POST | Asset | Active |
| `/api/assets/[id]` | `assets/[id]/route.ts` | GET, PUT, DELETE | Asset | Active |
| `/api/assets/[id]/assign` | `assets/[id]/assign/route.ts` | POST | AssetAssignment | Active |
| `/api/assets/[id]/repair` | `assets/[id]/repair/route.ts` | POST | RepairJob | Active |
| `/api/assets/[id]/return` | `assets/[id]/return/route.ts` | POST | ReturnRecord | Active |
| `/api/assets/[id]/scrap` | `assets/[id]/scrap/route.ts` | POST | DispositionRecord | Active |
| `/api/assets/[id]/sell` | `assets/[id]/sell/route.ts` | POST | DispositionRecord | Active |
| `/api/assignments` | `assignments/route.ts` | GET | AssetAssignment | Active |
| `/api/audit-logs` | `audit-logs/route.ts` | GET | AuditLog | Active |
| `/api/clients` | `clients/route.ts` | GET | Client | Active |
| `/api/dashboard/summary` | `dashboard/summary/route.ts` | GET | Asset, AuditLog | Active |
| `/api/departments` | `departments/route.ts` | GET | Department | Active |
| `/api/dispositions` | `dispositions/route.ts` | GET | DispositionRecord | Active |
| `/api/documents` | `documents/route.ts` | GET | Document | Active |
| `/api/email-log` | `email-log/route.ts` | GET | EmailLog | Active |
| `/api/employees` | `employees/route.ts` | GET | Employee | Active |
| `/api/export` | `export/route.ts` | GET | Multiple | **Stub (Pending)** |
| `/api/import` | `import/route.ts` | GET | ImportRun | Active |
| `/api/import/commit` | `import/commit/route.ts` | POST | Multiple | Active |
| `/api/import/preview` | `import/preview/route.ts` | POST | None | Active |
| `/api/invoices` | `invoices/route.ts` | GET | Invoice | Active |
| `/api/locations` | `locations/route.ts` | GET | Location | Active |
| `/api/repair-jobs` | `repair-jobs/route.ts` | GET | RepairJob | Active |
| `/api/repair-jobs/[id]`| `repair-jobs/[id]/route.ts` | PATCH | RepairJob | Active |
| `/api/returns` | `returns/route.ts` | GET | ReturnRecord | Active |
| `/api/vendors` | `vendors/route.ts` | GET | Vendor | Active |

---

## 5. Database Layer

**Prisma Models Documented:**
`Role`, `User`, `Client`, `Department`, `Location`, `Vendor`, `Employee`, `Asset`, `AssetSpecification`, `AssetAccessory`, `AssetAssignment`, `RepairJob`, `ReturnRecord`, `DispositionRecord`, `Invoice`, `Document`, `ApprovalRequest`, `Notification`, `EmailLog`, `AuditLog`, `ImportRun`.

**Relationships:**
- Full relational integrity using UUIDs.
- `User` links to `Role` and optionally `Employee`.
- `Client` isolates `Asset` and `Employee`.
- Core lifecycle actions link back to `Asset` (`AssetAssignment`, `RepairJob`, `ReturnRecord`, `DispositionRecord`).

**Enums:**
Extensive use of enums for entity status locking (e.g., `AssetStatus`, `AssetCategory`, `ReturnCondition`, `RepairStatus`, `DispositionType`, `AuditAction`).

**Migration Status:**
Two migrations exist (`20260506_backend_foundation`, `20260506215512_database_layer_refresh`). Schema matches code.

**Seed Data Coverage:**
`prisma/seed.ts` successfully seeds `Role`, `Client` (TESSELL, JUPITOR, etc.), `Department`, `Location`, `Vendor` (ZEN), and a single local admin user (`admin@itam.local`).

---

## 6. Import System

**What works:**
- Multi-sheet parsing and merging (12 sheet types).
- Safe idempotent operations (row-level isolated transactions).
- Duplicate detection (by `laptop_id` and `lap_no`).
- Status normalization mapping.
- FROM field (provenance) and Accessories parsing.
- Audit tracing for imported rows.
- Protection of manual edits (`hasManualAssetChanges()`).

**What is missing / broken:**
- No file size limits in memory buffering.
- Blocking synchronous commit (slow).
- `syncAccessories()` aggressively soft-deletes manual accessory overrides.
- No workbook hash deduplication.
- IST to UTC date skew in `parseDateInput()`.

**Manual Review & Unknown Statuses:**
- Unknown statuses fallback to `ACTIVE` (if employee assigned) or `READY_DISPATCH` (if unassigned). The raw status string is saved in `status_note`.
- Rows missing `employee_id` but having an employee name are flagged for manual review via `manualReviewReasons` JSON tracking.

---

## 7. Auth/RBAC Readiness

*The project is completely unauthenticated at this stage.*

- **Login page:** Exists as UI skeleton, no backend logic.
- **User table:** Exists in schema.
- **Role table:** Exists in schema.
- **Password hashing:** Schema supports `password_hash`.
- **Session management:** Missing.
- **Route protection:** Missing (no `middleware.ts`).
- **API authorization:** Missing.
- **Middleware:** Missing.
- **Permissions model:** Defined in PRD and seeded in DB, but not enforced in code.

---

## 8. Graphify State

- **`entity-map.md`**: Up to date with all Prisma models and fields.
- **`workflow-map.md`**: Documents Assign, Return, Handover, Repair, Sell, Scrap workflows.
- **`api-map.md`**: Maps dashboard UI routes to API endpoints and payload shapes.
- **`database-relationship-map.md`**: Details FKs and cardinality logic.
- **`migration-map.md`**: Sequential import steps for processing Excel sheets.
- **`feature-dependency-map.md`**: Reflects UI Polish phase completion, but retains warnings on missing API functionality (Handover, Auth, Export).
- **`changelog.md`**: Documents the recent DB refresh and import validation.

---

## 9. Technical Review Documents

**Summarizing `TECHNICAL_REVIEW_V2.md`:**

- **P0 Blockers (Security & Core Functions):**
  - No authentication or middleware protection.
  - All API errors return HTTP 400.
  - Raw Prisma error strings leak to client.
  - Handover workflow completely missing backend.
  - Export is a hardcoded stub.
  - HOLD and LOST workflows not implemented.
  - Missing partial unique index to enforce single active assignment in DB.
- **P1 Improvements (Quality & Data Integrity):**
  - Date shift issue (UTC vs IST).
  - `syncAccessories` overwriting manual UI states.
  - Assignment closed without ReturnRecord.
  - `changedBy` null in audit logs (pending auth).
  - Missing pagination on list APIs.
  - Import runs blocking HTTP.
  - Missing client-scoped isolation (Multi-tenant leak).
- **P2 Roadmap Items:**
  - DB-level Row Level Security (RLS).
  - Bulk employee email collection endpoint.
  - Fleet view by client page.
  - ZEN repair view page.
  - Pending clearance approval flow.
- **Recommended Build Order:**
  - Week 1: Security foundation (Auth, Middleware, Error Handling).
  - Week 2: Missing workflows (Handover, Hold/Lost, Unique Index).
  - Week 3: Data integrity & Export.
  - Week 4: Scalability (Pagination, Background Import).

---

## 10. Next-Step Recommendation (Phase B)

**Recommended Implementation Order for Codex:**

1. **Security Foundation (Auth)**
   - Implement NextAuth with Credentials Provider.
   - Secure all API endpoints via `src/middleware.ts`.
   - Update `errorResponse` helpers to sanitize Prisma exceptions.
2. **Missing Core Workflows**
   - Build `src/lib/workflows/handover.ts` (atomic transaction).
   - Wire `POST /api/assets/[id]/handover`.
   - Add the unique partial index constraint to `prisma/schema.prisma`.
3. **Data Integrity & Scalability**
   - Fix export functionality (`xlsx` generation).
   - Implement cursor-based pagination.
   - Fix IST date logic in `shared.ts`.
   - Thread `session.user.id` into `changedBy` in audit logs.

**Exact files Codex SHOULD modify:**
- `src/middleware.ts` (create)
- `src/app/api/auth/[...nextauth]/route.ts` (create)
- `src/app/api/**/*.ts` (add auth checks & error handling)
- `src/lib/workflows/handover.ts` (create)
- `src/lib/services/exports.ts` (replace stub)
- `src/lib/workflows/shared.ts` (date parsing fix)
- `src/lib/workflows/import.ts` (accessory syncing logic fix)
- `prisma/schema.prisma` (add index)
- `graphify/feature-dependency-map.md` (mark ✅ DONE as you progress)

**Exact files Codex SHOULD NOT touch:**
- `src/app/(dashboard)/**/page.tsx` (Antigravity's polished UI)
- `src/components/**`
- `docs/`
- `source-data/`

**Risks before implementing Auth/RBAC:**
The system is currently 100% open. Any network request to port 3000 can dump the entire database (via export or list endpoints) or corrupt/overwrite the data (via the import endpoint or direct POST actions). No deployment or demo to external stakeholders should happen until this is patched.

**Recommended Auth Approach:**
Use **NextAuth.js (v4)** with the `CredentialsProvider` and bcrypt. Leverage the existing `users` and `roles` Prisma tables. The NextAuth `session` callback must attach the user's `roleCode` and `clientId` (if applicable) so that API endpoints can enforce Role-Based Access Control and multi-tenant data isolation.
