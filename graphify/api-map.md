# API MAP - ITAM System
# Shared memory layer for frontend <-> backend integration

## Purpose
Maps each dashboard page and workflow form to the backend API route it uses, including the request shape, expected response, and fallback UI expectations.

---

## Response Contract

All API routes return:

```ts
{
  data: unknown | null;
  error: {
    code: string;
    message: string;
  } | null;
  meta: Record<string, unknown> | null;
}
```

UI rules:
- Show loading state before the first successful fetch.
- Show empty state when `data` is empty and `error` is null.
- Show inline error state when `error` is returned or the request fails.
- Keep form validation client-side first, then surface API validation errors under the form.
- `401` means unauthenticated and should trigger login flow.
- `403` means authenticated but not authorized for that action or client scope.

## Authentication

### Login page
- Page: `/login`
- Route: `POST /api/auth/callback/credentials` via NextAuth `signIn("credentials")`
- Request body:
  - `email`
  - `password`
- Result:
  - Creates JWT-backed NextAuth session
  - Session includes `user.id`, `user.email`, `user.roleCode`, `user.clientId`, `user.employeeId`
  - Successful login redirects to `/`

### Logout
- UI action: Header `Logout` button
- Route: `POST /api/auth/signout` via NextAuth `signOut()`
- Result:
  - Clears session cookies
  - Redirects to `/login`

### Route protection
- Public route:
  - `/login`
- Protected pages:
  - `/`
  - `/assets`
  - `/assets/*`
  - `/employees`
  - `/repairs`
  - `/dispositions`
  - `/invoices`
  - `/import`
  - `/audit`
  - `/reports`
  - `/settings`
  - `/workflows/*`
- Protected APIs:
  - all `/api/*` routes except `/api/auth/*`
  - `/api/health` is intentionally public for uptime and container checks

---

## Assets

### Asset list page
- Page: `/assets`
- Route: `GET /api/assets`
- Query params:
  - `search?: string`
  - `status?: AssetStatus`
  - `assignableOnly?: boolean`
  - `activeOnly?: boolean`
- Response data: `AssetRecord[]`
- UI behavior:
  - Search updates query string to API
  - Empty state when no matching assets exist
  - Error banner on failed fetch
  - Requires `VIEW_ASSETS` or `VIEW_OWN_ASSETS`
  - `EMPLOYEE` role receives only their active assigned assets

### Asset detail page
- Page: `/assets/[id]`
- Route: `GET /api/assets/:id`
- Response data: `AssetRecord`
- Includes:
  - `client`
  - `invoice`
  - `documents`
  - `auditLogs`
  - `assignmentHistory.employee`
  - `repairHistory.vendor`
  - `returnHistory`
  - `dispositionHistory`
- UI behavior:
  - Not-found empty state if asset is missing
  - History sections render independently from core asset metadata
  - Requires `VIEW_ASSETS` or `VIEW_OWN_ASSETS`

### Add asset
- Page: `/assets/new`
- Routes:
  - `GET /api/clients`
  - `POST /api/assets`
- Request body:
  - `lapNo`
  - `laptopId?`
  - `brand?`
  - `model?`
  - `status`
  - `clientId`
  - `conditionNote?`
  - `accessories?`
  - `invoice fields?`
- Validation:
  - `assetCreateSchema`
- UI behavior:
  - Disable submit while saving
  - Show field-level validation messages
  - Requires `MANAGE_ASSETS`

### Edit asset
- Page: `/assets/[id]/edit`
- Routes:
  - `GET /api/assets/:id`
  - `GET /api/clients`
  - `PUT /api/assets/:id`
- Validation:
  - `assetUpdateSchema`
- UI behavior:
  - Preload current asset values
  - Show save error without losing entered values
  - Requires `MANAGE_ASSETS`

---

## Employees

### Employee list page
- Page: `/employees`
- Route: `GET /api/employees`
- Query params:
  - `search?: string`
- Response data: `EmployeeRecord[]`
- Includes:
  - `department`
  - `location`
  - `_count.assignments`
- UI behavior:
  - Search filters server-side
  - Empty state when no employees match
  - Requires `VIEW_EMPLOYEES`
  - Non-super-admin users are filtered to their `clientId`

---

## Workflows

### Asset assignment
- Page: `/workflows/assign`
- Routes:
  - `GET /api/assets?assignableOnly=true`
  - `GET /api/employees`
  - `POST /api/assets/:id/assign`
- Request body:
  - `employeeId?`
  - `employeeName`
  - `employeeCode?`
  - `email?`
  - `departmentName?`
  - `locationName?`
  - `clientId`
  - `issueDate`
  - `expectedReturnDate?`
  - `issuedBy?`
  - `statusNote?`
- Validation:
  - `assignWorkflowSchema`
- Result:
  - Creates or links employee
  - Creates assignment
  - Moves asset to `ACTIVE`
  - Writes audit log
  - Requires `MANAGE_ASSIGNMENTS`

### Asset return
- Page: `/workflows/return`
- Routes:
  - `GET /api/assets?activeOnly=true`
  - `POST /api/assets/:id/return`
- Request body:
  - `returnedDate`
  - `returnLocationId?`
  - `receivedBy?`
  - `conditionStatus`
  - `missingAccessories?`
  - `returnNotes?`
  - `markRepairPending?: boolean`
- Validation:
  - `returnWorkflowSchema`
- Result:
  - Closes active assignment
  - Creates return record
  - Moves asset to `READY_DISPATCH` or `REPAIR_PENDING`
  - Writes audit log
  - Requires `MANAGE_ASSIGNMENTS`

### Asset handover
- Page: `/workflows/handover`
- Route:
  - `POST /api/assets/:id/handover`
- Request body:
  - `returnDate`
  - `condition`
  - `notes?`
  - `missingAccessories?`
  - `employeeId?`
  - `employeeCode?`
  - `employeeName?`
  - `clientId?`
  - `departmentId?`
  - `locationId?`
  - `issueDate`
  - `station`
  - `fromSource`
  - `accessories?`
- Validation:
  - `handoverWorkflowSchema`
- Result:
  - Closes the current active assignment
  - Creates a return record
  - Creates the next assignment in the same transaction
  - Creates handover document metadata in `asset_documents`
  - Appends a handover marker to `assets.source_chain`
  - Writes audit logs
  - Requires `MANAGE_ASSIGNMENTS`

### Asset hold / reserve
- Route:
  - `POST /api/assets/:id/hold`
- Request body:
  - `reason`
  - `expectedReleaseDate?`
  - `requestedBy?`
  - `notes?`
- Validation:
  - `holdWorkflowSchema`
- Result:
  - Moves asset to `HOLD`
  - Stores reason and release metadata in `status_note`
  - Writes audit log
  - Requires `MANAGE_ASSETS`

### Asset lost
- Route:
  - `POST /api/assets/:id/lost`
- Request body:
  - `lossDate`
  - `reportedBy`
  - `remarks`
  - `policeReportReference?`
- Validation:
  - `lostWorkflowSchema`
- Result:
  - Moves asset to `LOST`
  - Closes any active assignment with return metadata
  - Writes audit log
  - Requires `MANAGE_ASSETS`

### Repair tracking
- Page: `/repairs`
- Routes:
  - `GET /api/repair-jobs`
  - `GET /api/assets`
  - `GET /api/vendors`
  - `GET /api/locations`
  - `POST /api/assets/:id/repair`
  - `PATCH /api/repair-jobs/:id`
- Create request body:
  - `vendorId`
  - `issueDescription`
  - `sentDate`
  - `estimatedCost?`
  - `trackingNumber?`
  - `notes?`
- Update request body:
  - `status`
  - `receivedBackDate?`
  - `actualCost?`
  - `resolutionNotes?`
- Validation:
  - `repairWorkflowSchema`
  - `repairUpdateWorkflowSchema`
- Result:
  - Create path moves asset to `AT_REPAIR`
  - Update path can move asset to `READY_DISPATCH` or `DECOMMISSIONED`
  - `GET /api/repair-jobs` requires `VIEW_REPAIRS`
  - `POST /api/assets/:id/repair` and `PATCH /api/repair-jobs/:id` require `MANAGE_REPAIRS`

### Sale / scrap update
- Page: `/dispositions`
- Routes:
  - `GET /api/dispositions`
  - `GET /api/assets`
  - `GET /api/vendors`
  - `POST /api/assets/:id/sell`
  - `POST /api/assets/:id/scrap`
- Sell request body:
  - `buyerName`
  - `saleDate`
  - `saleAmount?`
  - `invoiceNumber?`
  - `notes?`
- Scrap request body:
  - `vendorId?`
  - `scrappedDate`
  - `recoveryAmount?`
  - `certificateNumber?`
  - `notes?`
- Validation:
  - `sellWorkflowSchema`
  - `scrapWorkflowSchema`
- Result:
  - Creates disposition record
  - Moves asset to `SOLD` or `DECOMMISSIONED`
  - Writes audit log
  - `GET /api/dispositions` requires `VIEW_DISPOSITIONS`
  - `POST /api/assets/:id/sell` and `POST /api/assets/:id/scrap` require `MANAGE_DISPOSITIONS`

---

## Finance

### Invoice data page
- Page: `/invoices`
- Routes:
  - `GET /api/invoices`
  - `GET /api/export?report=invoices`
- Query params:
  - `search?: string`
- Response data: `InvoiceRecord[]`
- UI behavior:
  - Server-side search
  - Export button downloads scoped CSV
  - `GET /api/invoices` requires `VIEW_INVOICES`

### Reports export
- Page: `/reports`
- Route: `GET /api/export?report=<reportKey>`
- Supported report keys:
  - `assets`
  - `employees`
  - `assignments`
  - `repairs`
  - `dispositions`
  - `invoices`
  - `audit`
- Response:
  - `text/csv` attachment
- UI behavior:
  - Download starts immediately for allowed roles
  - Report-level permissions apply:
    - `VIEW_ASSETS` -> assets
    - `VIEW_EMPLOYEES` -> employees
    - `VIEW_ASSIGNMENTS` -> assignments
    - `VIEW_REPAIRS` -> repairs
    - `VIEW_DISPOSITIONS` -> dispositions
    - `VIEW_INVOICES` -> invoices
    - `VIEW_AUDIT_LOGS` -> audit
  - `EMPLOYEE` role is blocked from report export
  - Client scoping is enforced for non-super-admin users

---

## Import

### Excel import preview
- Page: `/import`
- Routes:
  - `GET /api/import/template`
  - `POST /api/import/preview`
- Request:
  - `multipart/form-data`
  - file field: `file`
- Template response:
  - Excel attachment: `ITAM_Import_Template.xlsx`
- Response data:
  - preview rows
  - counts
  - duplicates
  - missing fields
  - warnings
  - errors
  - `workbookHash`
  - `duplicateImportRun?`
- UI behavior:
  - Template download should work before upload begins
  - Do not commit until preview succeeds
  - Show first rows and issue summary
  - Reject files larger than `25MB` before buffering
  - Reject unsupported file types; only `.xlsx` and `.xls` are accepted
  - `GET /api/import/template` requires `RUN_IMPORTS`
  - `POST /api/import/preview` requires `RUN_IMPORTS`

### Excel import commit
- Page: `/import`
- Routes:
  - `POST /api/import/commit`
  - `GET /api/import`
- Request:
  - `multipart/form-data`
  - file field: `file`
  - optional field: `force=true` to allow re-import of an identical workbook hash
- Commit response data:
  - created or updated counts
  - warnings
  - import run summary
- Import history response data:
  - `ImportRunRecord[]`
- UI behavior:
  - Disable commit while processing
  - Refresh import history after success
  - Reject files larger than `25MB` before buffering
  - Reject unsupported file types; only `.xlsx` and `.xls` are accepted
  - Duplicate workbook commits return a clean conflict error unless explicitly forced
  - `POST /api/import/commit` requires `RUN_IMPORTS`
  - `GET /api/import` requires `VIEW_IMPORT_HISTORY`

---

## Operations

### Health endpoint
- Route: `GET /api/health`
- Auth:
  - public
- Behavior:
  - returns `200` when the app is up and Prisma can query the database
  - returns `503` when the database is unavailable
  - does not expose secrets or internal stack traces

---

## Supporting Lookup APIs

Used to hydrate forms and detail pages:

| Route | Used By |
|---|---|
| `GET /api/clients` | asset create/edit, assignment |
| `GET /api/departments` | employee metadata expansion |
| `GET /api/locations` | repair and return forms |
| `GET /api/vendors` | repair and scrap forms |
| `GET /api/documents` | asset detail |
| `GET /api/email-log` | reserved for Phase 2 |

---

## Notes

- `docs/API_SPEC.md` was not present when this integration work was implemented.
- All frontend pages in scope now consume backend APIs rather than static placeholders.
- Report export now returns scoped CSV downloads for assets, employees, assignments, repairs, dispositions, invoices, and audit logs.
- Auth foundation now uses NextAuth credentials with JWT session data and middleware route protection.
- Multi-client isolation is enforced in the protected asset, employee, repair, disposition, invoice, assignment, dashboard, and import endpoints.
