# Demo Users

Seeded demo accounts for local QA and stakeholder walkthroughs.

## Default Demo Password

All demo users below use:

`Demo@12345`

## Bootstrap Admin

Existing bootstrap admin:

| Role | Name | Email | Password |
|---|---|---|---|
| `SUPER_ADMIN` | Seed Admin | `admin@itam.local` | `Admin@12345` |

## Demo Accounts

| Role | Name | Email | Client | Employee Code | Notes |
|---|---|---|---|---|---|
| `SUPER_ADMIN` | Aisha Patel | `aisha.patel@itam.local` | `AMD_OFFICE` | `AMD-ADM-9001` | Global access demo user |
| `IT_ADMIN` | Rohan Mehta | `rohan.mehta@itam.local` | `AMD_OFFICE` | `AMD-IT-4101` | Asset lifecycle and import access |
| `ASSET_MANAGER` | Priya Sharma | `priya.sharma@itam.local` | `AMD_OFFICE` | `AMD-AM-4102` | Has a seeded active asset assignment |
| `HR_VIEWER` | Kavya Iyer | `kavya.iyer@itam.local` | `TESSELL` | `TES-HR-5101` | Read-only employee and assignment access |
| `FINANCE_VIEWER` | Neha Gupta | `neha.gupta@itam.local` | `TESSELL` | `TES-FI-5102` | Read-only invoice and financial access |
| `EMPLOYEE` | Arjun Verma | `arjun.verma@itam.local` | `TESSELL` | `TES-EMP-5103` | Has a seeded active asset assignment |

## Seeded Demo Data

Two clients are covered:
- `AMD_OFFICE`
- `TESSELL`

Related seeded records include:
- active assigned assets for `Priya Sharma` and `Arjun Verma`
- one `AT_REPAIR` asset with a linked `Zen Computers` repair job
- one `SOLD` asset with linked disposition and invoice data
- audit log entries for demo user creation, seeded assets, assignments, repair, and sale/disposition setup
