# Changelog

## 2026-05-08

- Added NextAuth.js v4 credentials authentication using the existing `users` and `roles` tables.
- Added JWT/session enrichment with `user.id`, `user.email`, `user.roleCode`, `user.clientId`, and `user.employeeId`.
- Added `src/middleware.ts` route protection for all dashboard pages and all `/api/*` endpoints except `/api/auth/*`.
- Added RBAC permission mapping for `SUPER_ADMIN`, `IT_ADMIN`, `ASSET_MANAGER`, `HR_VIEWER`, `FINANCE_VIEWER`, and `EMPLOYEE`.
- Added client-scoped filtering for protected asset, employee, repair, disposition, invoice, assignment, and dashboard queries.
- Sanitized API error handling so raw Prisma errors are no longer returned to the UI.
- Wired `/login` to real NextAuth credential sign-in and connected the existing header `Logout` button to NextAuth sign-out.
- Updated seed data so `admin@itam.local` is provisioned as `SUPER_ADMIN` with bcrypt-hashed password `Admin@12345`.
- Added audit logging for login success/failure and threaded the acting user ID through core write workflows and import commit.
- Added `POST /api/assets/:id/handover` with an atomic return+assign transaction, handover document metadata, source-chain append, and audit logging.
- Added `POST /api/assets/:id/hold` and `POST /api/assets/:id/lost` with structured status notes and audit logging.
- Replaced the export placeholder with real client-scoped CSV export for assets, employees, assignments, repairs, dispositions, invoices, and audit logs.
- Reduced Prisma development logging by removing per-query console logging to improve local app responsiveness.
- Added startup env validation for `DATABASE_URL`, `NEXTAUTH_SECRET`, and `NEXTAUTH_URL`.
- Added public `GET /api/health` for app and database readiness checks.
- Fixed `/api/audit-logs` so client-scoped users only receive audit records for their own client-owned entities.
- Tightened HOLD so assigned assets must be returned before they can be placed on hold.
- Added import upload validation for extension, MIME type, and a 25MB size limit before buffering workbook contents.
- Added a production `Dockerfile`, `.dockerignore`, `docker-compose.prod.yml`, and ops runbook documentation.
- Fixed date-only workflow parsing so Excel/UI dates keep the intended calendar day for IST users.
- Tightened return workflow guards to require active/assignable lifecycle states and to ignore soft-deleted assignments.
- Completed LOST workflow closure tracing by closing the assignment and creating a linked `asset_returns` record when needed.
- Added import-side assignment closure tracing so workbook-driven deactivations create `asset_returns` records instead of silently flipping `is_active`.
- Added SHA256 workbook hash deduplication on `import_runs` and blocked duplicate workbook commits unless `force=true` is explicitly sent.
- Removed `updated_at` from `audit_logs` to keep audit rows append-only at the schema level.
- Added `scripts/backup-db.ps1` plus restore instructions in the ops runbook.

- Added UI for Handover, Hold, Lost workflows and wired to backend.
- Wired Export buttons on Reports and Invoices pages with loading and toast feedback.
- Added Add Employee modal on Employees directory page.
- Added AssetActions component with dynamic action buttons on Asset detail page.
- Added global shadcn Toaster for system feedback.

- Created docs/WORKFLOW_GUIDE.md with enterprise graphical workflow documentation.

## 2026-05-10

- Added `scripts/reset-test-data.ts` and `npm run db:reset-test-data` for safe local-only cleanup of operational import/workflow data without dropping the database.
- Preserved roles, users, clients, departments, locations, vendors, and login-linked employee records during reset so seeded authentication continues to work.
- Extracted seed helpers into `prisma/seed-support.ts` so reset/reseed logic reuses the existing reference and demo-user definitions instead of duplicating them.
- Added `scripts/generate-import-template.ts` and `npm run generate:import-template` to create `templates/ITAM_Import_Template.xlsx`.
- Added a protected download route at `GET /api/import/template`.
- Added a minimal `Download Import Template` action to the Import Data page and aligned the upload hint with the live backend rules (`.xlsx` / `.xls`, 25MB max).
- Updated import, workflow, ops, API, and migration documentation for fresh pilot import testing.

## 2026-05-11

- Completed comprehensive UI/UX refinement to achieve a cohesive "Light Enterprise" design language.
- Replaced all high-contrast dark mode styles and harsh borders with a refined `slate` and `indigo` palette featuring soft shadows and rounded corners.
- Updated all list pages (Assets, Employees, Repairs, Dispositions, Invoices, Audit) to standard premium card formats.
- Overhauled workflow form pages (Assign, Return, Handover) with enhanced visual hierarchy and soft indicator colors.
- Refined the Data Import interface with clear preview cards, better empty states, and polished drag-and-drop visuals.
- Updated the main Dashboard layout, including improved summary cards, activity timeline softening, and polished data presentation.
- Softened and modernized the Asset detail lifecycle timeline.

## 2026-05-13

- Added `scripts/install-demo.sh` for one-command Ubuntu EC2 demo deployment with Docker install, Compose setup, `.env.demo` generation, automatic `NEXTAUTH_SECRET`, migrations, seed, and health verification.
- Added `scripts/reseed-demo.sh` for rebuilding the demo dataset while preserving login users.
- Added `scripts/uninstall-demo.sh` for guarded teardown with optional volume removal and optional code deletion.
- Added `.env.demo.example` for demo/pilot deployment configuration.
- Updated `docker-compose.prod.yml` to read `DATABASE_URL` from the env file and to support configurable host app ports through `APP_PORT`.
- Updated `Dockerfile` so the runtime image includes `scripts/` and `templates/`, allowing reseed flows and template download inside the deployed container.
- Added `docs/AWS_DEMO_DEPLOYMENT.md` and updated the ops runbook for the AWS EC2 installer workflow.
