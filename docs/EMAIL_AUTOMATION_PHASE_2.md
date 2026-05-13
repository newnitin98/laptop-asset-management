# EMAIL AUTOMATION — Phase 2

**Version:** 1.0  
**Date:** 2026-05-06  
**Status:** Planned (Phase 2)

---

## 1. Overview

Phase 2 adds automated email notifications to eliminate manual follow-up for:
- Laptop handovers and assignments
- Return confirmations
- Repair status updates
- Warranty expiry alerts
- Payment due reminders

All emails are triggered by **system events** (status changes, workflow actions). No manual sending required.

---

## 2. Email Triggers

### 2.1 ASSIGNMENT — Laptop Issued to Employee

**Trigger:** `assignments.INSERT` with `is_active = TRUE`  
**Recipients:** New employee + Coordinator  
**Template:** `email/assignment-issued.html`

**Subject:** `Your Laptop Has Been Assigned — [LAP NO.] [BRAND] [MODEL]`

**Body includes:**
- Employee name
- Laptop brand, model, serial number
- Accessories list
- Issue date
- Coordinator name and contact
- Acknowledgement button → `[SYSTEM_URL]/acknowledge/[assignment_id]`
- Instructions for care and return process

**Employee Acknowledgement:**
- Click link → system marks `assignment.acknowledged_at = NOW()`
- Confirmation email sent back

---

### 2.2 RETURN — Laptop Returned by Employee

**Trigger:** `assignments.UPDATE` where `is_active` changes `TRUE → FALSE`  
**Recipients:** Employee (confirmation) + IT Admin  
**Template:** `email/return-confirmation.html`

**Subject:** `Laptop Return Confirmed — [LAP NO.]`

**Body includes:**
- Return date
- Condition recorded
- Missing accessories (if any)
- Note if repair is needed
- Next steps

---

### 2.3 HANDOVER — Laptop Transferred Employee to Employee

**Trigger:** Return + new Assignment in same transaction  
**Recipients:** Old employee (confirmation) + New employee (assignment notice) + Coordinator  
**Templates:** `email/handover-outgoing.html` + `email/assignment-issued.html`

---

### 2.4 REPAIR DISPATCH — Laptop Sent to ZEN

**Trigger:** `assets.status` changes to `AT_REPAIR`  
**Recipients:** IT Admin + Coordinator  
**Template:** `email/repair-dispatched.html`

**Subject:** `Laptop Sent for Repair — [LAP NO.] → ZEN Computers`

**Body includes:**
- Asset details
- Issue description
- Date sent
- Estimated return (if known)
- ZEN contact details

---

### 2.5 REPAIR COMPLETE — Laptop Back from ZEN

**Trigger:** `repair_jobs.status` changes to `COMPLETED`  
**Recipients:** IT Admin + Coordinator  
**Template:** `email/repair-completed.html`

**Subject:** `Repair Complete — [LAP NO.] Ready for Dispatch`

**Body includes:**
- What was repaired
- Parts replaced
- Repair cost
- New asset status
- Action required: assign or hold

---

### 2.6 WARRANTY EXPIRY ALERT

**Trigger:** Scheduled job — runs daily  
**Condition:** `assets.purchase_year` end year is within 90 / 30 / 7 days  
**Recipients:** IT Admin  
**Template:** `email/warranty-expiry.html`

**Subject:** `Warranty Expiring — [N] Laptops in Next [30] Days`

**Body includes:**
- Table of assets expiring with employee, location, model
- Action links: renew / decommission / flag

**Schedule:** Daily at 08:00 IST

---

### 2.7 PAYMENT DUE REMINDER

**Trigger:** Scheduled job — runs weekly  
**Condition:** `assets.bill_amt > 0 AND assets.paid_amt < assets.bill_amt AND assets.payment_date <= NOW() + 7 days`  
**Recipients:** Finance team  
**Template:** `email/payment-reminder.html`

**Subject:** `Payment Due — [N] Laptops Pending Payment`

**Body includes:**
- List of assets with outstanding balance
- Due date, bill_amt, paid_amt, balance
- Client name

---

### 2.8 BULK DISPATCH NOTIFICATION (Alter Domas pattern)

**Trigger:** Manual trigger by IT Admin — "Notify all recipients in dispatch batch"  
**Recipients:** All employees in the batch  
**Template:** `email/dispatch-batch.html`

**Subject:** `Your Laptop is on the Way — Expected Arrival [DATE]`

**Use case:** When multiple laptops are shipped from AMD Office to Alter Domas or other client batches.

---

## 3. Email Template Variables

All templates receive a common payload:

```json
{
  "employee_name": "SANDEEP B",
  "employee_id": "ITPL-398",
  "department": "TAG",
  "station": "ANANTAPUR",
  "client_name": "AMD Office",
  "asset": {
    "lap_no": "L/01",
    "laptop_id": "1P-QZMW2",
    "brand": "Dell Latitude",
    "model": "3400",
    "cpu": "i7-8565 U cpu @ 1.99GHz",
    "ram": "16GB",
    "hdd": "512GB",
    "accessories": ["mouse", "bag"]
  },
  "assignment": {
    "issue_date": "2026-02-08",
    "from_source": "Pranav",
    "acknowledge_url": "https://app.example.com/ack/abc123"
  },
  "coordinator": {
    "name": "Pranav Soneji",
    "email": "pranav@company.com"
  }
}
```

---

## 4. Technical Implementation

### 4.1 Email Service
- **Provider:** SendGrid (primary) or Nodemailer + SMTP
- **From address:** `it-assets@[company].com`
- **Reply-to:** Coordinator's email

### 4.2 Queue
- All emails go through a job queue (BullMQ / pg-boss).
- Failed emails → retry 3 times with exponential backoff.
- All sends logged to `email_log` table.

### 4.3 Email Log Table

```sql
CREATE TABLE email_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template      VARCHAR(100),
  recipient     VARCHAR(200),
  subject       VARCHAR(500),
  payload       JSONB,
  status        VARCHAR(20) DEFAULT 'QUEUED', -- QUEUED, SENT, FAILED
  sent_at       TIMESTAMPTZ,
  error         TEXT,
  entity_type   VARCHAR(50),
  entity_id     UUID,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 4.4 Acknowledgement Flow
```
Email → Employee clicks link
→ GET /api/assignments/:id/acknowledge
→ assignments.acknowledged_at = NOW()
→ Confirmation email sent
→ IT Admin notified
```

### 4.5 Scheduled Jobs

```
Daily  08:00 IST → warranty_expiry_check()
Weekly Mon 09:00 IST → payment_due_check()
```

---

## 5. Email Content Rules

- All emails in **plain English** (no technical jargon).
- Include laptop photo placeholder (or brand logo).
- Mobile-responsive HTML template.
- Unsubscribe link NOT required (internal transactional emails).
- Language: English only (Phase 2). Hindi optional Phase 3.

---

## 6. Rollout Plan

| Step | Action |
|---|---|
| 1 | Configure SMTP / SendGrid credentials in env |
| 2 | Build template engine (Handlebars or MJML) |
| 3 | Implement `email_log` table |
| 4 | Wire Assignment trigger → email queue |
| 5 | Test with 3 real assignments |
| 6 | Enable Return trigger |
| 7 | Enable Repair triggers |
| 8 | Enable scheduled jobs |
| 9 | Enable Warranty + Payment reminders |

---

## 7. Dependencies on Phase 1

Phase 2 requires these Phase 1 fields to be populated:

| Field | Why needed |
|---|---|
| `employees.email` | Recipient address |
| `assignments.issue_date` | Email date context |
| `assets.accessories` | What was sent |
| `assets.bill_amt`, `paid_amt` | Payment reminder |
| `assets.purchase_year` | Warranty alert |
| `coordinator.email` | Reply-to |
