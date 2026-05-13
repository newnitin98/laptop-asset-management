# PRD — Enterprise Laptop / IT Asset Management Tool

**Version:** 1.0  
**Date:** 2026-05-06  
**Author:** Lead Product Architect  
**Status:** Planning

---

## 1. Problem Statement

The organisation manages 400+ laptops across 90+ cities (India, Canada, USA, Dubai, Singapore) for multiple client organisations (Tessell, Jupitor, Kinective, Alter Domas, internal AMD Office, OS teams). The current process is:

- **Entirely manual** — tracked in a multi-sheet Excel file updated by hand.
- **Error-prone** — status values are inconsistent (`OK`, `Ok`, `OK IN USE`, `Ok in use` mean the same thing).
- **Not searchable** — no way to quickly find who has which laptop, or what its repair history is.
- **No automation** — handover, return, and repair workflows require manual emails.
- **Fragmented** — separate sheets per client (MASTER, TESSELL, JUPITOR, KINECTIVE, ZEN, ALTER DOMAS, OLD LAPTOP, SALE, OS-8+4=12) with duplicated data.

---

## 2. Goals

| Priority | Goal |
|---|---|
| P0 | Import existing Excel data into a structured database |
| P0 | Single source of truth for all assets across all clients |
| P0 | Normalised, auditable asset status lifecycle |
| P1 | Laptop distribution, return, and handover workflows |
| P1 | Repair and send-to-ZEN tracking |
| P1 | Sale / scrap / end-of-life tracking |
| P2 | Email automation for handover and return acknowledgements |
| P2 | Dashboard with per-client, per-location, per-status counts |
| P3 | Warranty expiry alerts, accessories tracking |

---

## 3. Users

| Role | Responsibilities |
|---|---|
| **IT Admin** | Full CRUD on all assets; runs imports; manages statuses |
| **Coordinator** | Assigns laptops to employees; initiates handover / return |
| **Client Manager** | View-only per their client; sees their fleet summary |
| **Finance** | Invoice tracking: BASIC, OTHER, TOTAL, GST, BILL AMT, PAID AMT |
| **Repair Partner (ZEN)** | Receives repair jobs; updates repair status |

---

## 4. Scope — Phase 1 (MVP)

### 4.1 Data Import
- Parse Excel file (all 13 sheets).
- Map columns to canonical database fields (see IMPORT_MAPPING.md).
- Normalise all status strings to a fixed enum.
- Detect and flag duplicates by LAPTOP_ID (serial number).
- Produce import error report.

### 4.2 Asset Registry
- Full asset profile: brand, model, CPU, RAM, HDD, year, laptop_id (serial), lap_no.
- Accessory tracking: bag, mouse, SSD, monitor/screen, headset, charger, keypad.
- Invoice fields: basic, other, total, GST, bill_amt, paid_amt, payment_date.
- Warranty year range (e.g., 20-21).

### 4.3 Assignment Management
- Assign laptop to employee (with employee_id, department, station/city, client).
- Record issue_date, from_source (coordinator/distributor name).
- Full assignment history — who had a laptop and when.

### 4.4 Status Lifecycle
- Normalised status enum (see Database Schema).
- Status change logs with timestamp, changed_by, notes.
- Statuses: ACTIVE, ACTIVE_MULTI, READY_DISPATCH, IN_TRANSIT, AT_REPAIR, REPAIR_PENDING, SOLD, SCRAPPED, LOST, HOLD, DECOMMISSIONED.

### 4.5 Repair Workflow
- Create repair job: laptop → repair partner (ZEN), issue description, date sent.
- Repair partner updates status, records parts used.
- Return from repair → back to READY_DISPATCH or ACTIVE.

### 4.6 Handover Workflow
- Employee A returns laptop.
- Laptop checked (condition, accessories).
- Laptop assigned to Employee B.
- Both events recorded in assignment history.

### 4.7 Return & Sale/Scrap
- Return: marks laptop as returned, stores return date and condition.
- Sale: records buyer, sale price, date. Marks laptop SOLD.
- Scrap: marks laptop SCRAPPED with reason.

### 4.8 Client Views
- Per-client filtered views matching current sheet tabs (TESSELL, JUPITOR, KINECTIVE, ALTER DOMAS, AMD Office, OS).
- Summary counts: total / active / repair / dispatch / sold.

---

## 5. Scope — Phase 2

### 5.1 Email Automation (see EMAIL_AUTOMATION_PHASE_2.md)
- Handover acknowledgement email to employee.
- Return confirmation email.
- Repair dispatch + completion notifications.
- Warranty expiry alerts.
- Payment due reminders.

### 5.2 Advanced Dashboard
- Fleet health: active vs repair vs idle.
- Age analysis: laptops by purchase year.
- Location map view.
- Client-wise cost summary.

---

## 6. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Import time for 437 rows | < 30 seconds |
| Page load (dashboard) | < 2 seconds |
| Concurrent users | 20 |
| Audit log retention | 5 years |
| Data export | Excel + CSV |

---

## 7. Out of Scope (Phase 1)

- MDM integration.
- Software license tracking.
- BYOD management.
- Physical barcode / QR scanning.
- Mobile app.

---

## 8. Key Constraints

- **Source of truth migration:** All 13 Excel sheets must be imported; no data loss.
- **Status normalisation:** ~40 freeform status strings → 11 canonical values.
- **FROM field:** Encodes multi-hop history (e.g., `AMZ-soneji-Pranav-AMD Office`) — must be parsed and stored as a chain, not discarded.
- **LAP NO. prefixes:** `L/`, `O/`, `I/`, `AD/`, `R/` identify asset categories.
- **Client isolation:** Each client's data must be filterable but stored in a single unified table.

---

## 9. Success Metrics

| Metric | Target |
|---|---|
| All 437 assets imported without loss | 100% |
| Status accuracy after normalisation | 100% |
| Time to find any asset by employee name | < 5 sec |
| Manual Excel updates eliminated | 100% (Phase 1 complete) |
| Handover workflow time reduction | > 50% |
