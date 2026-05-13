# OPS RUNBOOK - ITAM Studio

## Environment Variables

Required server variables:
- `DATABASE_URL`
- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`

Local development uses `.env`. Production containers should provide these values explicitly and must not rely on placeholder defaults.

## Health Check

Application health endpoint:
- `GET /api/health`

Expected responses:
- `200` when the app is running and Prisma can reach PostgreSQL
- `503` when the app is running but the database is unavailable

Example:

```bash
curl http://localhost:3000/api/health
```

## Database Migrations

Development:

```bash
npx prisma migrate dev
```

Production:

```bash
npx prisma migrate deploy
```

Run migrations before starting a newly built production app version.

## Local Test-Data Reset

Safe local-only reset command:

```bash
CONFIRM_RESET_TEST_DATA=true npm run db:reset-test-data
```

Optional reference-data re-assertion:

```powershell
$env:CONFIRM_RESET_TEST_DATA="true"
$env:RESEED_REFERENCE_DATA="true"
npm run db:reset-test-data
```

Safety guards:
- the script refuses to run when `NODE_ENV=production`
- the script requires `CONFIRM_RESET_TEST_DATA=true`
- it prints the delete plan before deleting data
- it does not drop the database
- it does not run `prisma migrate reset`

Reset scope:
- deletes operational/test data from assets, asset specifications, assignments, returns, repairs, dispositions, invoices, documents, accessories, notifications, approval requests, email logs, audit logs, and import runs
- deletes employee rows that are not linked to login users
- preserves roles, users, clients, departments, locations, and vendors

## Import Template

Generate the Excel template:

```bash
npm run generate:import-template
```

Generated file:
- `templates/ITAM_Import_Template.xlsx`

In-app download:
- `GET /api/import/template`
- available from the Import Data page via `Download Import Template`

Template operator rules:
- fill `Laptop_Assets` first
- use `YYYY-MM-DD` for date columns
- use dropdown values where available
- link `Invoices`, `Repairs`, and `Dispositions` rows by `Laptop ID`
- review the preview before commit

## Backup and Restore

PowerShell backup script:

```powershell
.\scripts\backup-db.ps1
```

Optional arguments:

```powershell
.\scripts\backup-db.ps1 -OutputPath .\backups\itam-manual.sql
.\scripts\backup-db.ps1 -DatabaseUrl $env:DATABASE_URL
```

The script requires:
- `DATABASE_URL` in the environment, or `-DatabaseUrl`
- `pg_dump` available on `PATH`

Restore pattern:

```powershell
psql $env:DATABASE_URL -f .\backups\itam-manual.sql
```

Recommended production practice:
- take scheduled backups with `pg_dump`
- store encrypted copies off-host
- test restore regularly in a non-production database

## Docker Build and Run

Build the production image:

```bash
docker build -t itam-studio:latest .
```

Run the production stack:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The production compose file connects the app to PostgreSQL over the internal Docker network using the `postgres` hostname.

## AWS Demo Installer

For a single-machine Ubuntu EC2 demo deployment:

```bash
chmod +x scripts/install-demo.sh
sudo ./scripts/install-demo.sh
```

Supporting scripts:

```bash
./scripts/reseed-demo.sh
./scripts/uninstall-demo.sh
```

Installer notes:
- creates `.env.demo`
- generates `NEXTAUTH_SECRET`
- auto-detects the public IP when possible to build `NEXTAUTH_URL`
- starts PostgreSQL and app containers through `docker-compose.prod.yml`
- runs `prisma migrate deploy`
- runs the demo seed
- verifies `/api/health`

See [AWS_DEMO_DEPLOYMENT.md](./AWS_DEMO_DEPLOYMENT.md) for the full EC2 walkthrough.

## Local Docker Database Workflow

For local database-only development:

```bash
docker compose up -d postgres
```

This keeps the existing host-based Next.js workflow unchanged.

## Fresh Import Validation Flow

Recommended local pilot sequence:

1. `CONFIRM_RESET_TEST_DATA=true npm run db:reset-test-data`
2. `npm run generate:import-template`
3. `npm run dev`
4. Sign in with a seeded admin or IT admin account.
5. Download the template from the Import Data page.
6. Fill and upload the workbook.
7. Confirm preview warnings/errors before commit.
8. Commit the import.
9. Validate dashboard counts plus Assets, Employees, Repairs, Dispositions, Audit Log, and Import History pages.

## Backup Placeholder

Longer-term enhancements still pending:
- retention policy automation
- encrypted object-storage upload
- scheduled restore verification job
