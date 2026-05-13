# MIGRATION MAP
# Shared memory layer for Excel import migration into ITAM

## PURPOSE

Documents how the live Excel workbook is transformed into normalized PostgreSQL records.

---

## IMPORT ORDER

```text
Workbook upload
  ->
Parse sheets and build merged preview rows
  ->
Create import_runs row (RUNNING)
  ->
For each merged row:
  1. department lookup/upsert
  2. location lookup/upsert
  3. asset create/update
  4. asset_specification create/update
  5. asset_accessories replace/import
  6. employee create/update when appropriate
  7. asset_assignment create/update/close
  8. asset_repair create/update when repair-like
  9. asset_sale create/update when sale-like
  10. asset_invoice create/update when finance data exists
  11. audit_logs append for every imported entity
  ->
Update import_runs row (COMPLETE or FAILED)
```

Additional import guards:
- SHA256 workbook hash is computed before commit
- duplicate `RUNNING` or `COMPLETE` workbook commits are blocked unless `force=true`
- when import closes an active assignment, it also creates or updates `asset_returns`
- import upload accepts `.xlsx` / `.xls` only and rejects files over `25MB` before buffering

---

## SHEET TO ENTITY FLOW

| Sheet Kind | Role | Primary Entities |
|---|---|---|
| `MASTER` | Main canonical registry | `assets`, `asset_specifications`, `employees`, `asset_assignments`, `asset_invoices`, `asset_accessories` |
| `ZEN` | Repair source | `assets`, `asset_repairs` |
| `ALTER_DOMAS` | Client allocation source | `assets`, `employees`, `asset_assignments` |
| `OLD_LAPTOP` | Old fleet source | `assets`, `asset_specifications`, `asset_accessories`, `asset_sales` when sale-like |
| `SALE` | Disposition source | `assets`, `asset_sales` |
| `ACTION`, `MAC`, `AMD_OFFICE`, `OS`, `TESSELL`, `JUPITOR`, `KINECTIVE` | Reference/view sheets | preview, duplicate detection, fallback import when unique only |
| `SUMMARY` | Aggregate-only | skipped |

---

## MERGE RULES

- Primary dedup key: `laptop_id`
- Secondary dedup key: `lap_no`
- Canonical sheets beat reference sheets
- `ZEN` and `SALE` can override lifecycle status during merge
- Reference/view sheets never override canonical `client_id`
- Missing both keys -> row skipped and recorded in `import_runs.errors`

---

## COMMIT SAFETY RULES

- Each row imports in its own Prisma transaction
- A failed row does not roll back the full workbook
- Existing assets with newer manual audit activity are skipped instead of overwritten
- Traceability is stored in `audit_logs.notes` as:

```text
[IMPORT] ROW (<import_run_id>) <sheet_name>#<row_number>
```

---

## LIVE VALIDATION RESULT (2026-05-07)

Workbook: `LAPTOP DATA (06-05-2026).xlsx`

- merged preview rows: `471`
- inserted assets: `466`
- updated assets: `5`
- imported employees: `410`
- imported repair records: `19`
- imported disposition records: `27`
- audit log records created for import activities: yes

---

## FRESH PILOT WORKBOOK FLOW (2026-05-10)

ITAM Studio now supports a generated operator template:

- generator command: `npm run generate:import-template`
- output: `templates/ITAM_Import_Template.xlsx`
- download route: `GET /api/import/template`

Template sheet mapping:

| Template Sheet | Main Targets |
|---|---|
| `Laptop_Assets` | `assets`, `asset_specifications`, `employees`, `asset_assignments`, `asset_accessories` |
| `Invoices` | `asset_invoices` |
| `Repairs` | `asset_repairs` |
| `Dispositions` | `asset_sales` |
| `Dropdown_Values` | operator guidance only; not imported |
| `README` | operator guidance only; not imported |

Fresh local test cycle:

1. `CONFIRM_RESET_TEST_DATA=true npm run db:reset-test-data`
2. keep seeded login users and their linked employee rows
3. generate or download the template
4. upload workbook for preview
5. commit workbook
6. validate counts in dashboard, assets, employees, repairs, dispositions, audit, and import history
