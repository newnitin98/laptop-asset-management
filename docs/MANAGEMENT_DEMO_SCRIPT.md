# MANAGEMENT DEMO SCRIPT - ITAM Studio

**Target Audience:** C-Suite, IT Operations Management, Client Success Leads  
**Duration:** 15–20 Minutes  
**Objective:** Demonstrate how ITAM Studio replaces fragile Excel workflows with a robust, auditable, multi-tenant asset management platform.

---

## 1. Introduction (2 mins)

### Business Problem Statement
"Currently, managing our 400+ IT assets across 90+ cities relies heavily on disjointed Excel spreadsheets. This leads to missing laptops, unaccounted depreciation, untracked repairs, and a lack of clear accountability when employees transition or leave."

### Excel Pain Points
"With Excel, anyone can overwrite a status without leaving a trace. We can't enforce rules—for example, assigning a laptop that is actually at the repair shop. Reporting takes hours of VLOOKUPs, and providing clients with isolated data extracts is risky and manual. ITAM Studio solves this by introducing enforced state machines, immutable audit trails, and strict role-based access."

---

## 2. Global View & Multi-Client Isolation (3 mins)

**Action:** Log in as **Super Admin** 
- **Email:** `aisha.patel@itam.local` 
- **Password:** `Demo@12345`

### Dashboard Overview
- **Page to open:** `/` (Dashboard)
- **Talking Points:** "As a Global Admin, I see the aggregate of all assets across all clients—AMD, Tessell, and internal inventory. I can see at a glance how many laptops are active, in repair, or ready for dispatch."
- **Expected Outcome:** Show the aggregate KPI numbers and the recent activity feed.

### Multi-Client Isolation
**Action:** Log out and log back in as **IT Admin (AMD Scope)**
- **Email:** `rohan.mehta@itam.local` 
- **Password:** `Demo@12345`

- **Page to open:** `/` (Dashboard) -> `/assets`
- **Talking Points:** "Now I've logged in as an IT Admin who only oversees the AMD account. Notice how the dashboard numbers have shrunk. If I go to the Asset Inventory, I physically cannot see Tessell's laptops. The system automatically scopes all database queries to the user's assigned client, ensuring zero risk of cross-client data leakage."
- **Expected Outcome:** The UI only displays AMD-related assets and employees.

---

## 3. The Onboarding / Import Workflow (3 mins)

**Action:** Remain logged in as **IT Admin** (`rohan.mehta@itam.local`).

### Live Import Demonstration
- **Page to open:** `/import`
- **Workflow Order:**
  1. Click **Upload Excel File**.
  2. Select the legacy `LAPTOP DATA.xlsx`.
  3. Click **Preview** then **Commit**.
- **Talking Points:** "When we onboard a new batch of laptops or migrate a spreadsheet, we don't do it manually. We upload the Excel file. ITAM Studio parses it, normalizes inconsistent statuses (like mapping 'With User' to 'ACTIVE'), creates the employee records, and sets up the active assignments automatically."
- **Expected Outcome:** The screen shows a success summary (e.g., "Inserted 150 assets, Skipped 0"). Emphasize that duplicate uploads are blocked via SHA256 file hashing.

---

## 4. Asset Lifecycle & Workflows (5 mins)

### Asset Assignment
- **Page to open:** `/workflows/assign`
- **Talking Points:** "Let's assign a laptop to a new hire. The system only lets me select laptops that are in the `READY_DISPATCH` state. I cannot accidentally assign a laptop that is currently marked as lost or under repair."
- **Action:** Select a READY laptop, assign it to an employee, and click Issue.

### Handover Workflow
- **Page to open:** `/workflows/handover`
- **Talking Points:** "A common operational pain is when Employee A gives their laptop directly to Employee B in a remote office. Normally, IT loses track of this. Our Handover workflow allows us to execute a Return from Employee A and an Assignment to Employee B simultaneously, in a single atomic database transaction."
- **Action:** Select an active laptop and execute the handover.

### HOLD and LOST Workflows
- **Page to open:** `/assets` -> Click into an Asset Detail page -> Click **More Actions**.
- **Talking Points:** "Sometimes legal or HR needs to freeze a laptop. We can place it on **Hold**, providing a required reason, which locks it from being assigned. If an asset is stolen, we can hit **Mark Lost**, which instantly closes the active assignment, logs the police report details, and removes it from active circulation."
- **Action:** Demonstrate opening the Hold and Lost dialog modals (no need to submit if you want to keep the asset clean).

### Repair Workflow
- **Page to open:** `/repairs`
- **Talking Points:** "When hardware breaks, we send it to our vendor, Zen Computers. The asset status shifts to `AT_REPAIR`. When it comes back, we log the invoice cost and the parts replaced. It then automatically returns to the `READY_DISPATCH` pool."
- **Expected Outcome:** Point out the repair pipeline UI and the tracking of repair costs.

---

## 5. Security, Reporting & Audit (4 mins)

### Export & Reporting
- **Page to open:** `/reports`
- **Talking Points:** "Reporting is instantaneous. Need a list of all active assignments for AMD? One click. The export engine respects the user's role—this IT Admin will only get a CSV of AMD's assets."
- **Action:** Click **Export All Data** and show the downloaded CSV.

### Audit Logs
- **Page to open:** `/audit`
- **Talking Points:** "This is the most critical feature for compliance. Every single action—every assignment, every status change, every import—is written to an immutable audit log. We know exactly *who* made the change, *when*, and what the *previous and new values* were."
- **Expected Outcome:** Show the detailed rows in the audit log table tracking the handover and assignments just performed.

### RBAC (Role-Based Access Control) Demo
**Action:** Log out and log in as **Finance Viewer (Tessell Scope)**
- **Email:** `neha.gupta@itam.local`
- **Password:** `Demo@12345`

- **Page to open:** `/invoices` and `/assets`
- **Talking Points:** "Finally, I am logged in as a Finance Viewer for Tessell. Notice that I do not have buttons to Assign or Return assets. My permissions are strictly read-only. However, I have full access to the Invoices and Dispositions pages to track hardware depreciation and repair costs."
- **Expected Outcome:** Demonstrate that action buttons are hidden or disabled, and the user can only see Tessell's financial data.

---

## 6. Conclusion (2 mins)

### Operational Benefits
"By adopting ITAM Studio, we achieve:
1. **100% Accountability:** No untracked handovers or undocumented status changes.
2. **Time Savings:** Instant reporting and bulk imports replace hours of manual spreadsheet reconciliation.
3. **Security:** Multi-tenant scoping ensures client data is never co-mingled or exposed to unauthorized staff."

### Future Roadmap
"Looking ahead, Phase 2 will introduce automated email triggers. When an IT admin assigns a laptop, the employee will automatically receive an acknowledgment email. We will also implement scheduled alerts for warranty expirations, ensuring we maximize the value of our hardware support contracts."

**[End of Demo]**
- Ask for questions from stakeholders.
