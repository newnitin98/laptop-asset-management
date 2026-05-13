# ITAM Studio Workflow Documentation

**Last Updated:** 2026-05-08  
**Audience:** Management, IT Operations, and Development Teams

---

## 1. Executive Overview

**ITAM Studio** (IT Asset Management Studio) is an enterprise-grade platform designed to track, manage, and audit the entire lifecycle of IT hardware—specifically laptops and peripherals—across multiple client organizations. 

**Who uses it:**
- **IT Administrators & Asset Managers** who handle daily hardware assignments, repairs, and stock inventory.
- **HR & Finance Viewers** who need read-only access for onboarding validations and financial reporting (invoices, cost tracking).
- **Global Management (Super Admins)** who oversee multiple clients and ensure compliance.

**Business Problem Solved:**
It replaces error-prone, static Excel spreadsheets with a single, transactional source of truth. ITAM Studio enforces strict state-machine rules (a laptop cannot be assigned if it's already lost or at repair), maintains immutable audit trails for every action, supports multi-client isolation, and provides one-click reporting and Excel exports.

---

## 2. End-to-End Asset Lifecycle

Every laptop flows through a strict state machine. Below is the complete lifecycle of an asset from import to end-of-life disposition.

```mermaid
stateDiagram-v2
    [*] --> READY_DISPATCH : Import Excel / New Inventory
    
    READY_DISPATCH --> ACTIVE : Assign to Employee
    ACTIVE --> ACTIVE : Handover (Employee A → B)
    
    ACTIVE --> READY_DISPATCH : Return (Good Condition)
    ACTIVE --> REPAIR_PENDING : Return (Damaged)
    
    REPAIR_PENDING --> AT_REPAIR : Send to Vendor
    AT_REPAIR --> READY_DISPATCH : Repair Complete
    AT_REPAIR --> DECOMMISSIONED : Cannot Repair
    
    READY_DISPATCH --> HOLD : Place on Hold
    ACTIVE --> HOLD : Place on Hold
    HOLD --> READY_DISPATCH : Release Hold
    
    ACTIVE --> LOST : Report Lost
    READY_DISPATCH --> LOST : Report Lost
    
    READY_DISPATCH --> SOLD : Disposition (Sale)
    DECOMMISSIONED --> SOLD : Disposition (Sale)
    
    SOLD --> [*]
    LOST --> [*]
    DECOMMISSIONED --> [*]
```

---

## 3. Role-Based Access Flow

The application leverages a strict Role-Based Access Control (RBAC) matrix implemented through NextAuth session claims and Prisma query filtering.

```mermaid
flowchart TD
    User([User]) --> Login{NextAuth / JWT}
    Login -->|Provides Role Claim| AccessControl
    
    AccessControl -->|SUPER_ADMIN| SuperAdmin[Global System Access across all Clients]
    AccessControl -->|IT_ADMIN| ITAdmin[Write Access: Assets, Workflows, Import within scoped Client]
    AccessControl -->|ASSET_MANAGER| AssetManager[Write Access: Assignments & Returns only]
    AccessControl -->|HR_VIEWER| HRViewer[Read-only: Employee & Assignment Data]
    AccessControl -->|FINANCE_VIEWER| FinViewer[Read-only: Invoices, Costs & Dispositions]
    AccessControl -->|EMPLOYEE| Emp[View own assigned assets only]
```

- **SUPER_ADMIN:** Can see and modify all data, export all reports, and manage all clients.
- **IT_ADMIN:** Can perform all operational workflows (Assign, Return, Handover, Repair) but **only** for employees and assets matching their `client_id`.
- **FINANCE_VIEWER:** Blocked from assigning or modifying assets, but can export invoices and view disposition recovery costs.

---

## 4. Multi-Client Isolation

For multi-tenant security, the system automatically filters database queries based on the logged-in user's `client_id`.

```mermaid
flowchart LR
    Session([User Session]) --> Middleware[API Route / Server Component]
    Middleware -->|Extracts client_id from Token| QueryScope[Prisma Query Builder]
    QueryScope -->|WHERE client_id = user.client_id| DB[(PostgreSQL)]
    DB --> FilteredAssets[Client-scoped Assets]
    DB --> FilteredEmployees[Client-scoped Employees]
    DB --> FilteredLogs[Client-scoped Audit Logs]
```

---

## 5. Excel Import Workflow

The foundational workflow for migrating off legacy spreadsheets or ingesting bulk purchases.

```mermaid
sequenceDiagram
    participant ITAdmin as IT Admin
    participant App as Import Engine
    participant DB as Database
    
    ITAdmin->>App: Uploads Excel (.xlsx)
    App->>DB: INSERT import_runs (status=RUNNING)
    App->>App: Validate & parse sheets (Hardware, Accessories)
    App->>App: Calculate workbook SHA256 (Duplicate Prevention)
    App->>DB: UPSERT Employees (by employee_id)
    App->>DB: UPSERT Assets (deduplication by laptop_id/lap_no)
    App->>DB: Create ACTIVE Assignments (for assigned rows)
    App->>DB: UPDATE import_runs (status=COMPLETE, rows_inserted)
    App->>DB: INSERT audit_log (action=IMPORT)
    App-->>ITAdmin: Display Import Summary Dashboard
```

### Clean-room local import testing

For a fresh local validation cycle:

1. Run `CONFIRM_RESET_TEST_DATA=true npm run db:reset-test-data`.
2. Download the workbook from `Import Data -> Download Import Template`.
3. Fill `Laptop_Assets` first, then add optional rows in `Invoices`, `Repairs`, and `Dispositions`.
4. Upload the workbook and review the preview summary for duplicates, missing fields, unknown statuses, and manual-review rows.
5. Commit the import only after the preview looks correct.

Notes:
- the reset script preserves login users and the employee records attached to those users so auth and client scoping still work
- duplicate workbook hashes are blocked unless the user explicitly forces a re-import
- imported assignment closures create return-trace records; the import does not silently deactivate assignments

---

## 6. Assignment Workflow

Issuing a laptop to a new or existing employee.

```mermaid
flowchart LR
    A[Asset in READY_DISPATCH] --> B{Select Employee}
    B --> C[Validate Asset Status]
    C --> D[Create Assignment Record]
    D --> E[Update Asset Status: ACTIVE]
    E --> F[Generate Audit Log]
```

---

## 7. Handover Workflow

A compound atomic transaction that simultaneously returns an asset from Employee A and assigns it to Employee B without returning it to the IT stockroom.

```mermaid
flowchart LR
    A[ACTIVE Asset] --> B[Close Employee A Assignment]
    B --> C[Capture Return Condition]
    C --> D[Create New Assignment for Employee B]
    D --> E[Generate Document Metadata]
    E --> F[Append B to asset.source_chain]
    F --> G[Commit Transaction + Audit Logs]
```

---

## 8. Return Workflow

Standard return of an asset to the IT pool.

```mermaid
flowchart LR
    A[ACTIVE Asset] --> B[Capture Date & Condition]
    B --> C[Close Active Assignment]
    C --> D[Create ReturnRecord]
    D -->|Condition: Good| E[Status: READY_DISPATCH]
    D -->|Condition: Damaged| F[Status: REPAIR_PENDING]
    E --> G[Audit Log]
    F --> G
```

---

## 9. Repair Workflow

Tracking damaged inventory sent to external vendors (e.g., Zen Computers).

```mermaid
flowchart LR
    A[REPAIR_PENDING] --> B[Send to Vendor]
    B --> C[Create RepairJob OPEN]
    C --> D[Status: AT_REPAIR]
    D --> E{Vendor Updates Status}
    E -->|COMPLETED| F[Log Cost & Parts -> READY_DISPATCH]
    E -->|CANNOT_REPAIR| G[Log Reason -> DECOMMISSIONED]
    F --> H[Audit Log]
    G --> H
```

---

## 10. HOLD Workflow

Temporarily freezing an asset so it cannot be assigned (e.g., pending legal clearance, HR investigation).

```mermaid
flowchart LR
    A[Asset] --> B[Admin applies Hold Reason]
    B --> C[Status: HOLD]
    C --> D[Store details in asset.status_note]
    D --> E[Audit Log]
```

---

## 11. LOST Workflow

Recording an asset that has been stolen or permanently misplaced.

```mermaid
flowchart LR
    A[Any Asset] --> B[Admin reports Lost]
    B --> C[Close Active Assignment]
    C --> D[Create ReturnRecord with next_status=LOST]
    D --> E[Status: LOST]
    E --> F[Store incident in asset.status_note]
    F --> G[Audit Log]
```

---

## 12. Disposition Workflow

Handling the end-of-life process for old or damaged hardware.

```mermaid
flowchart LR
    A[Asset to Retire] --> B[Disposition Approval]
    B --> C[Create DispositionRecord]
    C --> D{Disposition Type}
    D -->|SALE| E[Mark SOLD + Generate Invoice]
    D -->|SCRAP| F[Mark DECOMMISSIONED]
    E --> G[Audit Log]
    F --> G
```

---

## 13. Export Workflow

Generating CSV reports of system data.

```mermaid
sequenceDiagram
    participant User
    participant App as Next.js API
    participant DB as PostgreSQL
    
    User->>App: Request Export (e.g., ?report=assets)
    App->>App: Verify RBAC Permissions
    App->>App: Apply Client Isolation Filter
    App->>DB: Query Data
    DB-->>App: Dataset
    App->>App: Map to CSV buffer
    App-->>User: Trigger File Download
```

---

## 14. Audit Logging Flow

ITAM Studio guarantees an immutable audit trail. Any workflow that modifies an asset must do so inside a Prisma `$transaction` that also writes to `audit_log`.

```mermaid
flowchart TD
    A[API Route Handler] --> B{Prisma Transaction}
    B --> C[Update Primary Entity e.g., Asset]
    B --> D[Insert AuditLog Entry]
    B --> E[Commit]
    E --> F[Visible in Audit Trail Dashboard]
```

---

## 15. Demo User Guide

To test the role-based workflows and client isolation locally, use the seeded demo accounts detailed in `docs/DEMO_USERS.md`.

**Default Password for all accounts:** `Demo@12345`

| Use Case | Login Email | Expected Experience |
|---|---|---|
| **Super Admin Demo** | `admin@itam.local` | Full visibility. Can see AMD and TESSELL assets. Can export everything. |
| **IT Admin Demo** | `rohan.mehta@itam.local` | Scoped to `AMD_OFFICE`. Cannot see Tessell employees or assets. Can perform Assign/Return. |
| **Asset Manager Demo** | `priya.sharma@itam.local` | Scoped to `AMD_OFFICE`. Focuses on inventory management. |
| **HR Viewer Demo** | `kavya.iyer@itam.local` | Scoped to `TESSELL`. Read-only access to employees and assignments. Action buttons are hidden or disabled. |
| **Finance Viewer Demo** | `neha.gupta@itam.local` | Scoped to `TESSELL`. Can view the Financials/Invoices page and run cost exports. |
| **Employee Demo** | `arjun.verma@itam.local` | Can only view their currently assigned laptop details. |

---

## 16. Operational Flow for Daily Usage

For an IT Operations team adopting ITAM Studio, the typical daily runbook looks like this:

1. **Initial Setup (Import):**
   - Navigate to the **Import** tab.
   - Download the standard template if you are preparing a new workbook.
   - Upload the master Excel file (`LAPTOP DATA.xlsx`) or the generated import template workbook.
   - The system automatically creates Employees, Assets, and active Assignments based on the spreadsheet mapping.

2. **Validating Inventory:**
   - Use the **Dashboard** and **Asset Inventory** pages to verify total counts.
   - Assets without an employee name in Excel will show as `READY_DISPATCH`.
   - Assets with an employee name will show as `ACTIVE`.

3. **Issuing New Laptops:**
   - Go to an asset's detail page or the Assign workflow.
   - Select an employee from the dropdown, verify accessories, and submit. The asset becomes `ACTIVE`.

4. **Processing Terminations / Returns:**
   - Search the laptop by serial number.
   - Click **Return**, specify the condition (`GOOD` or `DAMAGED`).
   - If `GOOD`, it returns to inventory for the next hire.
   - If `DAMAGED`, it drops into the Repair queue.

5. **Managing Repairs:**
   - Navigate to **Repairs**. Send `REPAIR_PENDING` laptops to a vendor (e.g., Zen Computers).
   - Once fixed, update the repair job with the cost and mark it `COMPLETED` to return it to the active pool.

6. **Reporting & Auditing:**
   - Monthly, Finance can log in and visit the **Reports** or **Invoices** page to export CSVs of all active assignments or sale dispositions.
   - Security teams can review the **Audit Logs** to trace exactly who changed an asset's status and when.
