# HANDOVER WORKFLOW — Employee Laptop Handover Process

**Version:** 1.0  
**Date:** 2026-05-06

---

## 1. Overview

A handover occurs when a laptop is transferred from one employee to another. This is the most frequent lifecycle event. In the current Excel system, it is tracked via the FROM column (e.g., `TG-Yakhoob-Sonali-Kiran-Zen` = the chain of who held the laptop) and by updating the EMPLOYEE NAME column.

The new system must capture both the departure and arrival as explicit events.

---

## 2. Handover Types

| Type | Trigger | Notes |
|---|---|---|
| **Direct Handover** | Employee A gives to Employee B directly | Same station; device stays in field |
| **Coordinator Handover** | Device returned to AMD Office, then dispatched | Most common; goes through Pune/AMD |
| **Remote Handover** | Shipped from one city to another | Tracked via In Transit status |
| **Repair-then-Handover** | Device returned → repaired at ZEN → assigned to new employee | Multi-step |
| **Client Handover** | Laptop assigned to a client employee | e.g., Tessell, Jupitor, Kinective |

---

## 3. Workflow Steps

### Step 1 — Initiate Return (Old Employee)

**Actor:** Coordinator / IT Admin  
**Action:** Mark existing assignment as returned.

Fields captured:
- Return date
- Return condition: GOOD / DAMAGED / INCOMPLETE
- Return notes (missing accessories, physical damage)
- Returned accessories list (check against assignment accessories)

**System action:**
- `assignments` → set `is_active = FALSE`, `return_date = today`, `return_condition`, `return_notes`
- `assets` → set `status = READY_DISPATCH` (if good) or `REPAIR_PENDING` (if damaged)
- `audit_log` → INSERT with action = `RETURN`

---

### Step 2 — Check Condition

**Actor:** IT Admin / AMD Office  

| Condition | Next Action |
|---|---|
| GOOD — all accessories present | Move to READY_DISPATCH |
| GOOD — accessories missing | Record missing items; still READY_DISPATCH |
| DAMAGED — minor | Flag for repair; status = REPAIR_PENDING |
| DAMAGED — major | Send to ZEN; status = AT_REPAIR |
| NOT WORKING | Send to ZEN; status = AT_REPAIR |

---

### Step 3 — Dispatch to New Employee (if READY_DISPATCH)

**Actor:** Coordinator  
**Action:** Assign laptop to new employee.

Fields captured:
- New employee name
- New employee ID (ITPL-xxx, OS#xx, etc.)
- Department
- Station (city)
- Issue date (today)
- Client (if applicable)
- From source (coordinator name)
- Accessories being sent

**System action:**
- `employees` → UPSERT employee record
- `assignments` → INSERT new record with `is_active = TRUE`
- `assets` → set `status = ACTIVE`, update `from_source`
- `audit_log` → INSERT with action = `ASSIGN`

---

### Step 4 — Dispatch Notification (Phase 2)

Email sent to new employee:
- Laptop details (brand, model, serial, accessories)
- Coordinator contact
- Acknowledgement link / form

---

## 4. Direct Handover (Employee-to-Employee)

When Employee A hands directly to Employee B without going through AMD Office:

```
Employee A ──return()──► HOLD ──assign()──► Employee B
```

- System records A's return with condition.
- Immediately creates new assignment for B.
- FROM field updated to encode the chain.
- Status briefly = HOLD during processing.

---

## 5. Repair-Then-Handover

```
Employee A ──return()──► REPAIR_PENDING
                              │
                         sendToRepair()
                              │
                         AT_REPAIR (ZEN)
                              │
                         repairComplete()
                              │
                         READY_DISPATCH
                              │
                         assign()
                              │
                         Employee B ── ACTIVE
```

---

## 6. Multi-Device Employees

Some employees have 2 devices (status `OK IN USE-1`, `OK IN USE-2`).

Rule:
- Each device gets its own assignment record.
- `assignment.notes` = `"Multi-device: device 1 of 2"` etc.
- Both assignments can be active simultaneously for same employee.

---

## 7. Handover Form Fields (UI)

### Return Tab
| Field | Type | Required |
|---|---|---|
| Asset (lap_no / serial) | Search / Autocomplete | Yes |
| Return Date | Date | Yes |
| Returning Employee | Autocomplete | Yes |
| Condition | Dropdown (GOOD / DAMAGED / INCOMPLETE) | Yes |
| Missing Accessories | Multi-select | No |
| Notes | Textarea | No |

### Assign Tab
| Field | Type | Required |
|---|---|---|
| Asset | Auto-filled from return | Yes |
| New Employee Name | Text | Yes |
| Employee ID | Text | Yes |
| Department | Dropdown | Yes |
| Station / City | Autocomplete | Yes |
| Client | Dropdown | Yes |
| Issue Date | Date | Yes |
| Accessories Sending | Multi-select | No |
| From / Coordinator | Text | Yes |

---

## 8. Validation Rules

- Cannot assign a laptop that is `AT_REPAIR` or `SOLD` or `LOST`.
- Cannot close an assignment that doesn't exist or is already closed.
- Cannot have two active assignments for the same asset (DB-enforced unique index).
- Issue date cannot be in the future.
- Return date must be ≥ Issue date of current assignment.

---

## 9. FROM Field Update Logic

On each handover, append the new coordinator/source to the source_chain:

```
Initial:  ["AMZ", "soneji"]
After 1:  ["AMZ", "soneji", "Pranav"]
After 2:  ["AMZ", "soneji", "Pranav", "AMD Office"]
```

The `from_source` field stores the latest raw value; `source_chain` stores full history.

---

## 10. Excel Comparison

| Excel Manual Step | System Replacement |
|---|---|
| Edit EMPLOYEE NAME column | New assignment record created |
| Edit STATUS column by hand | Status auto-updated by workflow |
| Edit FROM column | source_chain auto-updated |
| No return date recorded | Return date captured in assignment |
| No condition tracking | Return condition captured |
| No history | Full assignment history in DB |
