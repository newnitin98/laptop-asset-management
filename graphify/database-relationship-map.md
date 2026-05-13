# DATABASE RELATIONSHIP MAP - ITAM System
# Shared memory layer for Claude, Codex, Antigravity

## RELATIONSHIP DIAGRAM

```
roles (1) ----------< users (M) >---------- (0..1) employees

clients (1) --------< assets (M)
clients (1) --------< employees (M)
departments (1) ----< employees (M)
locations (1) ------< employees (M)

assets (1) ---------< asset_specifications (0..1)
assets (1) ---------< asset_accessories (M)

assets (1) ---------< asset_assignments (M) >-------- (M) employees
departments (1) ----< asset_assignments (M)
locations (1) ------< asset_assignments (M)

assets (1) ---------< asset_returns (M)
asset_assignments (1) -> asset_returns (0..1)
locations (1) ------< asset_returns (M)

assets (1) ---------< asset_repairs (M) >------------ (M) vendors
locations (1) ------< asset_repairs (M)

assets (1) ---------< asset_sales (M) >-------------- (M) vendors
assets (1) ---------< asset_invoices (0..1)

assets (1) ---------< approval_requests (M)
asset_assignments (1) < approval_requests (M)
users (1) ----------< approval_requests (requested_by)
users (1) ----------< approval_requests (resolved_by)

assets (1) ---------< asset_documents (M)
asset_assignments (1) < asset_documents (M)
employees (1) ------< asset_documents (M)
asset_repairs (1) --< asset_documents (M)
asset_returns (1) --< asset_documents (M)
asset_sales (1) ----< asset_documents (M)
asset_invoices (1) -< asset_documents (M)
approval_requests (1) < asset_documents (M)

users (1) ----------< notifications (M)
users (1) ----------< email_logs (M)
email_logs (1) -----> notifications (0..1)

audit_logs is polymorphic by entity_type + entity_id
import_runs is standalone but referenced by audit_logs and documents metadata
```

## FOREIGN KEYS

| Table | FK Column | References | On Delete |
|---|---|---|---|
| users | role_id | roles.id | `RESTRICT` |
| users | employee_id | employees.id | `SET NULL` |
| employees | client_id | clients.id | `SET NULL` |
| employees | department_id | departments.id | `SET NULL` |
| employees | location_id | locations.id | `SET NULL` |
| assets | client_id | clients.id | `SET NULL` |
| asset_specifications | asset_id | assets.id | `RESTRICT` |
| asset_accessories | asset_id | assets.id | `RESTRICT` |
| asset_assignments | asset_id | assets.id | `RESTRICT` |
| asset_assignments | employee_id | employees.id | `RESTRICT` |
| asset_assignments | department_id | departments.id | `SET NULL` |
| asset_assignments | location_id | locations.id | `SET NULL` |
| asset_returns | asset_id | assets.id | `RESTRICT` |
| asset_returns | assignment_id | asset_assignments.id | `RESTRICT` |
| asset_returns | location_id | locations.id | `SET NULL` |
| asset_repairs | asset_id | assets.id | `RESTRICT` |
| asset_repairs | vendor_id | vendors.id | `SET NULL` |
| asset_repairs | location_id | locations.id | `SET NULL` |
| asset_sales | asset_id | assets.id | `RESTRICT` |
| asset_sales | vendor_id | vendors.id | `SET NULL` |
| asset_invoices | asset_id | assets.id | `RESTRICT` |
| approval_requests | asset_id | assets.id | `SET NULL` |
| approval_requests | assignment_id | asset_assignments.id | `SET NULL` |
| approval_requests | requested_by_user_id | users.id | `SET NULL` |
| approval_requests | resolved_by_user_id | users.id | `SET NULL` |
| asset_documents | asset_id | assets.id | `SET NULL` |
| asset_documents | assignment_id | asset_assignments.id | `SET NULL` |
| asset_documents | employee_id | employees.id | `SET NULL` |
| asset_documents | repair_id | asset_repairs.id | `SET NULL` |
| asset_documents | return_record_id | asset_returns.id | `SET NULL` |
| asset_documents | disposition_id | asset_sales.id | `SET NULL` |
| asset_documents | invoice_id | asset_invoices.id | `SET NULL` |
| asset_documents | approval_request_id | approval_requests.id | `SET NULL` |
| notifications | user_id | users.id | `SET NULL` |
| notifications | email_log_id | email_logs.id | `SET NULL` |
| email_logs | user_id | users.id | `SET NULL` |

## UNIQUE CONSTRAINTS

| Table | Constraint | Columns | Purpose |
|---|---|---|---|
| roles | `roles_code_key` | `code` | stable role lookup |
| users | `users_email_key` | `email` | login uniqueness |
| users | `users_employee_id_key` | `employee_id` | one user per employee |
| clients | `clients_code_key` | `code` | stable client lookup |
| departments | `departments_code_key` | `code` | normalized dept lookup |
| locations | `locations_code_key` | `code` | normalized location lookup |
| vendors | `vendors_code_key` | `code` | normalized vendor lookup |
| employees | `employees_employee_id_key` | `employee_id` | employee dedup |
| assets | `assets_lap_no_key` | `lap_no` | asset number dedup |
| assets | `assets_laptop_id_key` | `laptop_id` | serial dedup |
| asset_specifications | `asset_specifications_asset_id_key` | `asset_id` | one spec row per asset |
| asset_returns | `asset_returns_assignment_id_key` | `assignment_id` | one structured return per assignment |
| asset_invoices | `asset_invoices_asset_id_key` | `asset_id` | one invoice row per asset |
| notifications | `notifications_email_log_id_key` | `email_log_id` | optional one-to-one mail linkage |
| asset_assignments | `uq_asset_active_assignment` | `asset_id WHERE is_active = TRUE AND is_deleted = FALSE` | one active assignment per asset |

## COMMON QUERY PATTERNS

### Current owner with department and location
```sql
SELECT
  a.lap_no,
  a.status,
  e.employee_id,
  e.name,
  d.code AS department_code,
  l.city AS location_city,
  aa.issue_date
FROM assets a
JOIN asset_assignments aa
  ON aa.asset_id = a.id
 AND aa.is_active = TRUE
 AND aa.is_deleted = FALSE
LEFT JOIN employees e ON e.id = aa.employee_id
LEFT JOIN departments d ON d.id = aa.department_id
LEFT JOIN locations l ON l.id = aa.location_id
WHERE a.is_deleted = FALSE;
```

### Asset with invoice and open repair state
```sql
SELECT
  a.lap_no,
  a.laptop_id,
  a.status,
  ai.invoice_ref,
  ai.total_amount,
  ar.status AS repair_status
FROM assets a
LEFT JOIN asset_invoices ai ON ai.asset_id = a.id AND ai.is_deleted = FALSE
LEFT JOIN asset_repairs ar
  ON ar.asset_id = a.id
 AND ar.is_deleted = FALSE
 AND ar.status IN ('OPEN', 'IN_PROGRESS')
WHERE a.is_deleted = FALSE;
```

### Approval queue for pending clearance
```sql
SELECT
  apr.id,
  apr.type,
  apr.status,
  a.lap_no,
  u.email AS requested_by
FROM approval_requests apr
LEFT JOIN assets a ON a.id = apr.asset_id
LEFT JOIN users u ON u.id = apr.requested_by_user_id
WHERE apr.status = 'PENDING'
  AND apr.is_deleted = FALSE
ORDER BY apr.created_at DESC;
```

## INDEXES

| Index | Table | Columns |
|---|---|---|
| `idx_users_role` | users | `role_id` |
| `idx_assets_client_status` | assets | `client_id, status` |
| `idx_asset_assignments_asset_active` | asset_assignments | `asset_id, is_active` |
| `uq_asset_active_assignment` | asset_assignments | `asset_id WHERE is_active = TRUE AND is_deleted = FALSE` |
| `idx_import_runs_workbook_hash` | import_runs | `workbook_hash` |
| `idx_asset_repairs_asset_status` | asset_repairs | `asset_id, status` |
| `idx_asset_sales_asset_type` | asset_sales | `asset_id, type` |
| `idx_asset_documents_entity_type` | asset_documents | `entity_type` |
| `idx_approval_requests_status` | approval_requests | `status` |
| `idx_notifications_user_status` | notifications | `user_id, status` |
| `idx_email_logs_entity` | email_logs | `entity_type, entity_id` |
| `idx_audit_logs_entity` | audit_logs | `entity_type, entity_id` |
| `idx_audit_logs_created` | audit_logs | `created_at DESC` |
