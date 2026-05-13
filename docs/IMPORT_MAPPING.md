# IMPORT MAPPING - Excel to Database

**Version:** 1.3  
**Date:** 2026-05-10

---

## 1. Workbook Routing

ITAM Studio now supports two workbook entry points:

- the legacy source workbook `source-data/LAPTOP DATA (06-05-2026).xlsx` for migration validation
- the downloadable user-facing template `templates/ITAM_Import_Template.xlsx` for fresh pilot imports

The live workbook `source-data/LAPTOP DATA (06-05-2026).xlsx` contains both canonical sheets and reference/view sheets.

### Canonical sheets

| Sheet Pattern | Import Role | Main Targets |
|---|---|---|
| `MASTER*` | Primary asset registry | `assets`, `asset_specifications`, `employees`, `asset_assignments`, `asset_invoices`, `asset_accessories` |
| `ZEN*` | Repair state source | `assets`, `asset_repairs` |
| `ALTER DOMAS*` | Client assignment source | `assets`, `employees`, `asset_assignments` |
| `OLD LAPTOP*` | Old fleet source | `assets`, `asset_specifications`, `asset_accessories`, `asset_sales` when sale-like statuses appear |
| `SALE*` | Disposition source | `assets`, `asset_sales` |

### Reference / overlay sheets

These sheets are parsed for preview, duplicate detection, and fallback insertion when a row exists only there. If the same asset also exists in a canonical sheet, the canonical sheet wins.

| Sheet Pattern | Role |
|---|---|
| `ACTION*` | Reference copy of `MASTER` |
| `MAC*` | Reference copy of `MASTER` |
| `AMD Office*` | Reference copy of `MASTER` |
| `OS-8+4=12*` | Reference / subset sheet with additional status variants |
| `TESSELL*` | Client view sheet |
| `JUPITOR*` | Client view sheet |
| `KINECTIVE*` | Client view sheet |

### Non-import sheet

| Sheet Pattern | Role |
|---|---|
| `SUMMARY*` | Aggregate-only sheet; never imported |

---

## 2. Dedup and Merge Rules

- Primary dedup key: `laptop_id`
- Secondary dedup key: `lap_no`
- If `laptop_id` is missing and `lap_no` exists:
  import the row, warn, and dedup on `lap_no`
- If both are missing:
  skip the row and append an error to `import_runs.errors`
- If the same asset appears on multiple sheets:
  merge the row group into one preview/commit record
- Canonical sheets override reference/view sheets
- `ZEN*` and `SALE*` can override lifecycle status during merge
- Reference/view sheets never override a canonical asset's `client_id`

---

## 3. Live Column Mapping

### Header-based sheets

These sheets use header detection and support column order differences:

- `MASTER*`
- `ACTION*`
- `MAC*`
- `AMD Office*`
- `ZEN*`
- `TESSELL*`
- `JUPITOR*`
- `KINECTIVE*`
- `OS-8+4=12*`
- `ALTER DOMAS*`

### Fixed-layout sheets

These sheets do not have reliable import headers and are mapped by index:

- `SALE*`
- `OLD LAPTOP*`

### Field mapping

| Excel Header / Position | DB Field | Table |
|---|---|---|
| `FROM` | `from_source` | `assets` |
| parsed `FROM` chain | `source_chain` | `assets` |
| `LAP NO.` / `Laptop No` | `lap_no` | `assets` |
| `LAP NO.` prefix | `asset_category` | `assets` |
| `LAPTOP ID.` / `Serial No` | `laptop_id` | `assets` |
| `LAPTOP BRAND` / `Laptop Model` | `brand` | `assets` |
| `MODEL` | `model` | `assets` |
| `CONFIGRATION` | `cpu` | `assets`, `asset_specifications` |
| `RAM` | `ram` | `assets`, `asset_specifications` |
| `HDD` | `hdd` | `assets`, `asset_specifications` |
| `YEAR` | `purchase_year` | `assets`, `asset_specifications` |
| `WARRANTY` | `warranty` | `assets`, `asset_specifications` |
| `STATUS` | `status` | `assets` |
| original status text | `status_note` | `assets` |
| first `OTHER` column | `accessories` | `assets`, `asset_accessories` |
| `SCREEN` | `monitor_screen` | `assets`, `asset_specifications` |
| `NO` | `monitor_no` | `assets`, `asset_specifications` |
| `ID` | `employee_id` | `employees` |
| `EMPLOYEE NAME` / `Assigned to Employee` | `name` | `employees` |
| `DEPT` | `department_id` via code lookup | `employees`, `asset_assignments` |
| `STATION` | `location_id` via city/code lookup | `employees`, `asset_assignments`, `asset_repairs` |
| `ISSUE DATE` / `Issue date` | `issue_date` | `asset_assignments`, `asset_repairs`, `asset_sales` |
| `INVOICE` | `invoice_ref` | `asset_invoices` |
| `BASIC` | `basic_amount` | `asset_invoices` |
| second `OTHER` column | `other_amount` | `asset_invoices` |
| `TOTAL` | `total_amount` | `asset_invoices` |
| `GST` | `gst_amount` | `asset_invoices` |
| `BILL AMT` | `bill_amount` | `asset_invoices` |
| `PAID AMT` | `paid_amount` | `asset_invoices` |
| `PAYMENT DATE` | `payment_date` | `asset_invoices` |

---

## 4. Status Normalization

The only stored asset statuses are:

```text
ACTIVE
READY_DISPATCH
PENDING_CLEARANCE
IN_TRANSIT
AT_REPAIR
REPAIR_PENDING
HOLD
SOLD
LOST
DECOMMISSIONED
CLIENT_ASSIGNED
```

Rules:

- Status mapping lives only in `src/lib/import/status-map.ts`
- Mapping is case-insensitive after trim + whitespace normalization
- `OK` and `OK IN USE` are context-sensitive:
  - employee present -> `ACTIVE`
  - no employee -> `READY_DISPATCH`
- Sale phrases on `ZEN*` stay `AT_REPAIR` if the asset is still physically with ZEN
- Unknown status falls back to:
  - `ACTIVE` when an assignee exists
  - `READY_DISPATCH` when no assignee exists
- Unknown statuses are flagged for manual review and preserved in `status_note`

Examples:

| Raw Value | Canonical |
|---|---|
| `OK` | `ACTIVE` or `READY_DISPATCH` depending on employee fields |
| `READY For Dispatch after clearance` | `PENDING_CLEARANCE` |
| `TO SHIP ZEN FOR REPAIR # 27/9` | `AT_REPAIR` |
| `NEED TO REPAIR` | `REPAIR_PENDING` |
| `AT ZEN AND SALE/use spair parts` | `AT_REPAIR` |
| `SALE` | `SOLD` |
| `LOST` | `LOST` |
| `HOME` / `PJ` / `BARODA` / `KIRAN` / `?` | `HOLD` + manual review |

---

## 5. Preview Validation Output

Preview returns:

- total rows found
- valid merged rows
- duplicate serial numbers
- duplicate lap numbers
- missing employee ID count
- missing serial number count
- unknown status count
- unmapped columns
- rows requiring manual review
- per-sheet routing summary

Manual review is triggered by:

- unknown or ambiguous status
- conflicting canonical sheet values
- employee name present but employee ID missing
- business-state ambiguity such as `HOME`, `PJ`, `BARODA`, `KIRAN`, or `?`

---

## 6. Commit Rules

During commit:

- an `import_runs` row is created with `RUNNING`
- each merged row is imported in its own Prisma transaction
- one row failure does not roll back the full workbook
- `assets`, `asset_specifications`, `asset_accessories`, `employees`, `asset_assignments`, `asset_repairs`, `asset_sales`, and `asset_invoices` are created or updated as needed
- every imported record writes an `audit_logs` row
- audit notes include the source sheet and row number for traceability
- if an existing asset has newer manual audit activity, the import skips that row and logs a warning instead of overwriting it
- duplicate workbook hashes are blocked at commit time unless `force=true` is explicitly supplied

---

## 7. Standard Import Template

Generate the template with:

```bash
npm run generate:import-template
```

Download it in the app from:

- `Import Data -> Download Import Template`
- or `GET /api/import/template`

Workbook sheets:

- `README`
- `Laptop_Assets`
- `Invoices`
- `Repairs`
- `Dispositions`
- `Dropdown_Values`

Template rules:

- use canonical asset statuses from the dropdown sheet
- use `YYYY-MM-DD` for date-only fields
- keep one laptop per row in `Laptop_Assets`
- link support sheets by `Laptop ID`
- fill invoice/repair/disposition rows only when those records exist
- sample rows are included and may be replaced before upload

---

## 8. Fresh Local Test Procedure

To validate import behavior from a clean local state without dropping the database:

```bash
CONFIRM_RESET_TEST_DATA=true npm run db:reset-test-data
```

Optional reference/user re-assertion:

```bash
$env:CONFIRM_RESET_TEST_DATA="true"
$env:RESEED_REFERENCE_DATA="true"
npm run db:reset-test-data
```

Reset behavior:

- deletes imported operational data: assets, assignments, returns, repairs, dispositions, invoices, documents, accessories, notifications, approval requests, email logs, audit logs, and import runs
- deletes employee rows that are not linked to login users
- preserves roles, users, clients, departments, locations, vendors, and the employee rows required by seeded login accounts

Validation after reset:

- login still works with seeded accounts
- imported assets are cleared
- imported import history is cleared
- seeded login employees remain so RBAC/client-scoped authentication still functions

---

## 9. FROM Parsing

Example:

```text
AMZ-soneji-Pranav-AMD Office
```

Stored as:

```json
["AMZ", "soneji", "Pranav", "AMD Office"]
```

Rules:

- Preserve the raw value in `assets.from_source`
- Parse the chain into `assets.source_chain`
- Protect phrases such as `AMD Office`, `Zen Computers`, and `Alter Domas`

---

## 10. Accessory Parsing

Canonical accessory outputs:

```text
bag
mouse
SSD
headset
charger
keypad
battery
monitor
wifi
RAM upgrade
```

Examples:

| Raw Value | Parsed |
|---|---|
| `BAG-RAM / Headset` | `["bag","headset","RAM upgrade"]` |
| `Mouse-SSD` | `["mouse","SSD"]` |
| `CHARGER,WIFI` | `["charger","wifi"]` |

---

## 11. Missing Field Detection

The parser flags:

| Condition | Result |
|---|---|
| missing `laptop_id` and `lap_no` | error + skip row |
| missing `employee_id` with employee name present | warning + manual review |
| missing `laptop_id` with `lap_no` present | warning; dedup falls back to `lap_no` |
| invalid numeric field | set null + warning |
| invalid date field | set null + warning |
