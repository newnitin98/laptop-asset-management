# AGENTS.md — Multi-Agent Collaboration Guide
# Enterprise Laptop / IT Asset Management Tool

**Project codename:** ITAM  
**Last updated:** 2026-05-07  
**Maintained by:** Lead Product Architect

---

## 1. Project Goal

Build an **Enterprise IT Asset Management (ITAM) tool** that replaces a manual Excel-based workflow for tracking 400+ laptops across 90+ cities and multiple client organisations.

The system must:
- Import all existing Excel data without loss
- Provide a single source of truth for all laptop assets
- Support assign, return, handover, repair, sale, and scrap workflows
- Enforce normalised, auditable asset status across the full lifecycle
- Deliver email automation for notifications (Phase 2)

All planning documents are in `docs/`. All agent shared memory is in `graphify/`.

---

## 2. Folder Structure

```
laptop-asset-management/
│
├── AGENTS.md                        ← YOU ARE HERE. Read before touching anything.
│
├── source-data/
│   └── LAPTOP DATA (06-05-2026).xlsx   ← Original Excel. READ ONLY. Never modify.
│
├── docs/                            ← Human-readable planning docs
│   ├── PRD.md                       ← Product requirements
│   ├── SYSTEM_DESIGN.md             ← Architecture, modules, API routes
│   ├── DATABASE_SCHEMA.md           ← All tables, columns, enums, indexes
│   ├── IMPORT_MAPPING.md            ← Excel → DB column mapping, status normalisation
│   ├── HANDOVER_WORKFLOW.md         ← Handover, return, repair workflows in detail
│   └── EMAIL_AUTOMATION_PHASE_2.md  ← Email triggers, templates, queue design
│
├── graphify/                        ← Agent shared memory layer (READ FIRST, ALWAYS)
│   ├── entity-map.md                ← Every entity, every field, every enum value
│   ├── workflow-map.md              ← All workflows as input → steps → output
│   ├── database-relationship-map.md ← FKs, cardinality, SQL patterns, indexes
│   ├── automation-flow.md           ← Event → action map, import pipeline, job flows
│   ├── feature-dependency-map.md   ← Build order, dependencies, feature flags, risks
│   └── api-map.md                  ← Dashboard page → API route → request/response → UI fallback
│
├── prisma/
│   └── schema.prisma                ← Database schema (source of truth for DB)
│
├── src/
│   ├── app/                         ← Next.js app router pages
│   │   ├── (dashboard)/             ← Dashboard, fleet view
│   │   ├── assets/                  ← Asset detail, edit, history
│   │   ├── import/                  ← Excel import UI
│   │   └── api/                     ← API route handlers
│   │       ├── assets/
│   │       ├── assignments/
│   │       ├── repair-jobs/
│   │       ├── clients/
│   │       ├── employees/
│   │       ├── import/
│   │       └── export/
│   │
│   ├── lib/
│   │   ├── db.ts                    ← Prisma client singleton
│   │   ├── import/                  ← Excel import pipeline
│   │   │   ├── parser.ts            ← Sheet parser + column mapper
│   │   │   ├── status-map.ts        ← Status normalisation map
│   │   │   ├── accessories-parser.ts
│   │   │   └── from-field-parser.ts
│   │   ├── workflows/               ← Business logic (assign, return, repair, sell, handover)
│   │   │   ├── shared.ts            ← ensureAllowedStatus(), parseDateInput()
│   │   │   ├── assign.ts            ✅ exists
│   │   │   ├── return.ts            ✅ exists
│   │   │   ├── repair.ts            ✅ exists
│   │   │   ├── disposition.ts       ✅ exists (sell + scrap)
│   │   │   ├── import.ts            ✅ exists
│   │   │   └── handover.ts          ⚠️ MISSING — P0-03, must be built next
│   │   ├── email/                   ← Phase 2 email automation
│   │   │   ├── queue.ts
│   │   │   └── templates/
│   │   └── validators/              ← Status gates, input validation
│   │
│   ├── components/                  ← React UI components
│   │   ├── assets/
│   │   ├── forms/
│   │   └── shared/
│   │
│   └── types/                       ← Shared TypeScript types
│       └── index.ts
│
├── tests/
│   ├── unit/                        ← Unit tests (workflows, parsers)
│   ├── integration/                 ← DB + API integration tests
│   └── fixtures/                    ← Test data / mock Excel rows
│
└── scripts/
    └── seed.ts                      ← Client seed data, enum seed
```

---

## 3. Mandatory — Read Graphify Before Making Any Changes

> **This rule has no exceptions. Every agent must follow it on every task.**

Before writing, editing, or deleting any code or schema:

1. **Read `graphify/entity-map.md`** — Know every entity and every field.
2. **Read `graphify/workflow-map.md`** — Know every workflow's inputs, steps, and outputs.
3. **Read `graphify/database-relationship-map.md`** — Know every FK, join pattern, and index.
4. **Read `graphify/automation-flow.md`** — Know every event trigger and consequence.
5. **Read `graphify/feature-dependency-map.md`** — Know what must be built before your feature and what is currently broken.
6. **Read `graphify/api-map.md`** — Know which API route backs each UI page before building or wiring any component.

**Why:** The graphify layer is the single shared memory across Claude, Codex, and Antigravity. Without reading it, an agent will duplicate fields, break relationships, miss automations, or build in the wrong order.

**When to update graphify:** After completing any feature, update the relevant graphify file(s). Never let graphify fall behind the actual code. See Section 9.

---

## 4. Agent Roles

### 4.1 Claude — Architect and Planner

**Primary responsibilities:**
- Maintain and update all files in `docs/` and `graphify/`
- Make all architectural decisions (schema changes, new entities, workflow changes)
- Resolve conflicts between agents on design questions
- Review and approve schema migrations before they are applied
- Write and update `AGENTS.md`
- Perform code review when asked

**Claude does NOT:**
- Write production frontend components unless specifically asked
- Run migrations autonomously
- Delete or restructure files without communicating the change in `graphify/`

**Claude's output:** Documentation, schema, architectural specs, graphify updates, code review.

---

### 4.2 Codex — Backend and Database Engineer

**Primary responsibilities:**
- Implement Prisma schema from `docs/DATABASE_SCHEMA.md`
- Build all API routes under `src/app/api/`
- Build all workflow logic under `src/lib/workflows/`
- Build the import pipeline under `src/lib/import/`
- Write unit and integration tests for all backend logic
- Run and manage database migrations

**Codex must:**
- Read all graphify files before starting any task
- Follow the status normalisation map in `docs/IMPORT_MAPPING.md` exactly
- Enforce the status gate rules from `graphify/automation-flow.md`
- Never invent new status values — only use the 11 in `graphify/entity-map.md`
- Keep all workflow logic inside `src/lib/workflows/` — no business logic in API routes
- Add an audit log entry for every state-changing operation

**Codex does NOT:**
- Change the database schema without Claude reviewing the change
- Modify any file in `docs/` or `graphify/` except `feature-dependency-map.md` (mark features complete)
- Send emails directly — only queue them in `email_log`

---

### 4.3 Antigravity — Frontend and UI Engineer

**Primary responsibilities:**
- Build all React components under `src/components/`
- Build all Next.js pages under `src/app/`
- Implement forms for all workflows (assign, return, handover, repair, sell, import)
- Build the dashboard, asset list, client views, and audit trail UI
- Handle file upload UI for Excel import

**Antigravity must:**
- Read all graphify files before starting any UI task
- Consume only the API routes defined in `docs/SYSTEM_DESIGN.md` — never hit the DB directly from UI code
- Match field names exactly as defined in `graphify/entity-map.md`
- Reflect the correct 11 status values and their display labels in every dropdown and badge
- Never hardcode status strings — import from `src/types/index.ts`

**Antigravity does NOT:**
- Write backend logic, DB queries, or Prisma calls
- Modify schema, migrations, or workflow files
- Modify `docs/` or `graphify/` files

---

## 5. Coding Standards

### 5.1 Language and Runtime
- **TypeScript** everywhere. `strict: true`. No `any` without a comment explaining why.
- **Node.js 20+**. No CommonJS — use ES modules throughout.
- **Next.js 14** App Router. No Pages Router.

### 5.2 Naming Conventions

| Item | Convention | Example |
|---|---|---|
| Files | kebab-case | `assign-workflow.ts` |
| React components | PascalCase | `AssetDetailCard.tsx` |
| Functions | camelCase | `normaliseStatus()` |
| DB tables | snake_case | `repair_jobs` |
| DB columns | snake_case | `issue_date`, `laptop_id` |
| Prisma models | PascalCase | `RepairJob` |
| Env vars | SCREAMING_SNAKE | `DATABASE_URL` |
| Constants | SCREAMING_SNAKE | `MAX_RETRY_COUNT` |
| Types / Interfaces | PascalCase | `AssetWithAssignment` |
| Enums | PascalCase values | `AssetStatus.ACTIVE` |

### 5.3 API Routes

- All routes return `{ data, error, meta }` shape.
- On error: `{ data: null, error: { code, message }, meta: null }`.
- On success: `{ data: <payload>, error: null, meta: { count?, page? } }`.
- Use HTTP status codes correctly: 200, 201, 400, 401, 403, 404, 409, 422, 500.
- No business logic in route handlers — delegate to `src/lib/workflows/`.

```typescript
// ✅ Correct pattern
export async function POST(req: Request) {
  const body = await req.json();
  const result = await assignWorkflow(body);  // logic is in the workflow
  return NextResponse.json({ data: result, error: null, meta: null }, { status: 201 });
}

// ❌ Wrong — business logic in route
export async function POST(req: Request) {
  const body = await req.json();
  await db.assignment.create({ ... });  // NO
  await db.asset.update({ ... });       // NO
}
```

### 5.4 Database Rules

- **Never use raw SQL** unless a Prisma limitation makes it unavoidable. Document why.
- All state-changing DB operations must be wrapped in a **Prisma transaction** (`$transaction`).
- Every transaction that changes `assets.status` must also INSERT into `audit_log` in the same transaction.
- **Never delete rows** from `assets`, `assignments`, `employees`, or `audit_log`. Use `is_deleted = true` or `is_active = false`.
- Add indexes for every column used in `WHERE` or `JOIN` conditions.

### 5.5 Import Pipeline Rules

- The status normalisation map lives in `src/lib/import/status-map.ts`. It is the **only** place status strings are mapped. Never map statuses anywhere else.
- Import must be idempotent: running the same file twice must produce the same DB state.
- Primary dedup key: `laptop_id` (hardware serial). Secondary: `lap_no`.
- If `laptop_id` is null: use `lap_no` as dedup key and log a warning.
- All import errors are collected and returned in `import_runs.errors` JSONB. Never throw and abort mid-import.

### 5.6 Error Handling

- Use typed error classes: `WorkflowError`, `ValidationError`, `ImportError`.
- Log errors with context: `{ workflow, assetId, step, error }`.
- Never expose raw DB errors to the API response.
- Status gate failures return HTTP 422 with `{ code: 'INVALID_STATUS_TRANSITION', currentStatus, attemptedAction }`.

### 5.7 Environment Variables

```env
DATABASE_URL=                  # Required. Postgres connection string.
NEXTAUTH_SECRET=               # Required. Auth secret.
NEXTAUTH_URL=                  # Required. App base URL.
SMTP_HOST=                     # Phase 2. Email host.
SMTP_PORT=                     # Phase 2. Email port.
SMTP_USER=                     # Phase 2. Email user.
SMTP_PASS=                     # Phase 2. Email password.
EMAIL_FROM=                    # Phase 2. Sender address.
ENABLE_EMAIL=false             # Phase 2 feature flag.
ENABLE_SCHEDULER=false         # Phase 2 feature flag.
```

Never commit `.env` or `.env.local`. Use `.env.example` with placeholder values only.

---

## 6. Documentation Update Rules

After completing any feature, you MUST update docs in the same commit or PR. No exceptions.

| Change Made | Files to Update |
|---|---|
| New DB table or column | `docs/DATABASE_SCHEMA.md`, `graphify/entity-map.md`, `graphify/database-relationship-map.md` |
| New workflow or workflow change | `docs/HANDOVER_WORKFLOW.md` or relevant doc, `graphify/workflow-map.md` |
| New API route | `docs/SYSTEM_DESIGN.md`, `graphify/api-map.md` |
| New email trigger | `docs/EMAIL_AUTOMATION_PHASE_2.md`, `graphify/automation-flow.md` |
| New automation / event handler | `graphify/automation-flow.md` |
| New feature started | `graphify/feature-dependency-map.md` — mark as IN_PROGRESS |
| Feature completed | `graphify/feature-dependency-map.md` — mark as DONE |
| New import mapping rule | `docs/IMPORT_MAPPING.md` |
| New status value | `docs/DATABASE_SCHEMA.md`, `graphify/entity-map.md`, `src/types/index.ts` |
| Folder structure changed | `AGENTS.md` (Section 2) |

**Rule: Never add a status value that is not in `graphify/entity-map.md`.**  
**Rule: If a schema change breaks the import mapping, update `docs/IMPORT_MAPPING.md` in the same PR.**

---

## 7. Mandatory — Every Feature Must Update `graphify/feature-dependency-map.md`

This is non-negotiable. The feature dependency map is how agents know what is built and what is not.

When **starting** a feature:
```markdown
<!-- In feature-dependency-map.md, update the row -->
| Assign workflow | Layer 0 + Employee CRUD | 🔄 IN_PROGRESS — Codex |
```

When **completing** a feature:
```markdown
| Assign workflow | Layer 0 + Employee CRUD | ✅ DONE — 2026-05-10 |
```

Status markers to use in the map:
- `⬜ NOT_STARTED` — default
- `🔄 IN_PROGRESS — <AgentName>` — being built
- `✅ DONE — YYYY-MM-DD` — complete and tested
- `🚫 BLOCKED — <reason>` — cannot proceed

No agent may mark a feature `✅ DONE` without tests passing.

---

## 8. Testing Rules

### Required coverage
- **Import pipeline:** Unit test each sheet parser, status normaliser, FROM parser, accessories parser.
- **Workflows:** Unit test every workflow function with valid and invalid inputs.
- **Status gate:** Test every invalid status transition returns the correct error.
- **API routes:** Integration test every route (happy path + error path).
- **Import dedup:** Test that running the same import twice does not create duplicate assets.

### Test file locations
```
tests/unit/import/status-map.test.ts
tests/unit/import/from-parser.test.ts
tests/unit/workflows/assign.test.ts
tests/unit/workflows/return.test.ts
tests/unit/workflows/handover.test.ts
tests/unit/workflows/repair.test.ts
tests/integration/api/assets.test.ts
tests/integration/api/assignments.test.ts
tests/integration/import/excel-import.test.ts
tests/fixtures/sample-rows.ts         ← Real Excel rows for test data
```

### Test rules
- Tests use a **separate test database** — never run against production or development DB.
- Tests must be runnable with `npm test` without any manual setup.
- No test may depend on the order of other tests.
- Use `beforeEach` to reset DB state — never share state between tests.
- Minimum: one test per status transition (11 statuses × valid transitions = required coverage).

---

## 9. Git Commit Rules

### Commit message format
```
<type>(<scope>): <short description>

[optional body — what and why, not how]

[optional: Updated graphify: <file1>, <file2>]
```

### Types
| Type | When to use |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `schema` | DB schema or migration change |
| `docs` | Documentation update only |
| `graphify` | Graphify file update only |
| `test` | Adding or fixing tests |
| `refactor` | Code restructuring, no behaviour change |
| `chore` | Config, dependencies, tooling |
| `import` | Changes to import pipeline |

### Examples
```
feat(workflows): implement assign and return workflow with audit log

Updated graphify: feature-dependency-map.md (Assign workflow → DONE)
```
```
schema(assets): add acknowledged_at to assignments table for Phase 2

Updated graphify: entity-map.md, database-relationship-map.md
```
```
graphify(entity-map): add email_log entity for Phase 2 email queue
```

### Commit rules
- One logical change per commit. Do not bundle unrelated changes.
- Every `feat` or `schema` commit must reference which graphify files were updated (in commit body or footer).
- Never commit directly to `main`. Use feature branches.
- Branch naming: `feat/assign-workflow`, `fix/import-dedup`, `schema/add-repair-cost`, `docs/update-prd`.
- A PR must not be merged if any of the following are missing: tests, graphify update, docs update.

---

## 10. Rule — No Agent May Rewrite Unrelated Files

An agent working on Feature X **must not** modify files that belong to Feature Y.

**Specifically:**
- If you are building the `assign` workflow, do not touch `repair.ts`, `sell.ts`, or any UI component.
- If you are building the import pipeline, do not modify API routes or workflow files.
- If you are building UI for the asset list, do not modify Prisma schema or workflow logic.
- If you are updating graphify for one feature, do not restructure graphify files for unrelated features.

**If you notice a bug or issue in an unrelated file:**
- Add a `// TODO [AgentName YYYY-MM-DD]: <description>` comment in the file.
- Document it in a separate commit with type `chore` or open a tracked issue.
- Do not fix it inline unless the fix is a single-line, obviously safe change.

**Why:** Unrelated rewrites cause merge conflicts, break other agents' in-progress work, and make PRs impossible to review cleanly.

---

## 11. Source Data Rules

```
source-data/LAPTOP DATA (06-05-2026).xlsx
```

- **READ ONLY.** No agent may modify, rename, move, or delete this file.
- It is the ground truth for the initial data import.
- All analysis of this file's structure is already documented in `docs/IMPORT_MAPPING.md`.
- When writing import tests, copy specific rows into `tests/fixtures/sample-rows.ts` as typed objects — do not read the original file in tests.

---

## 12. Status Values — Canonical Reference

These are the only valid status values. Never add, rename, or remove without updating all four locations: `DATABASE_SCHEMA.md`, `entity-map.md`, `src/types/index.ts`, and `prisma/schema.prisma`.

```
ACTIVE             — In use by employee
READY_DISPATCH     — Available in inventory, ready to assign
PENDING_CLEARANCE  — Available but needs admin sign-off first
IN_TRANSIT         — Being shipped
AT_REPAIR          — At ZEN Computers or repair partner
REPAIR_PENDING     — Needs repair, not yet sent
HOLD               — Blocked; reason in status_note
SOLD               — Sold to buyer
LOST               — Reported lost
DECOMMISSIONED     — Retired, end of life
CLIENT_ASSIGNED    — Directly assigned to client org
```

---

## 13. Quick Reference — Who Owns What

| Area | Owner | May also edit |
|---|---|---|
| `docs/` | Claude | All agents (with Claude review) |
| `graphify/` | Claude (architecture) | All agents (feature-dependency-map.md) |
| `prisma/schema.prisma` | Codex | Claude (review required for changes) |
| `src/lib/workflows/` | Codex | — |
| `src/lib/import/` | Codex | — |
| `src/app/api/` | Codex | — |
| `src/components/` | Antigravity | — |
| `src/app/(pages)/` | Antigravity | — |
| `src/types/index.ts` | Claude / Codex | All agents (read; write with approval) |
| `tests/` | Codex (backend) / Antigravity (UI) | — |
| `AGENTS.md` | Claude | — |
| `source-data/` | NO AGENT | Humans only |
