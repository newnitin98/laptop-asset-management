# STATUS NORMALIZATION MAP
# Shared memory layer for Excel status -> canonical asset status

## CANONICAL OUTPUTS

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

---

## CONTEXT RULES

- `OK` and `OK IN USE` depend on assignee context:
  - employee present -> `ACTIVE`
  - no employee -> `READY_DISPATCH`
- `ZEN` rows remain repair-oriented unless clearly finished elsewhere
- Unknown statuses are preserved in `status_note` and flagged for manual review

---

## EXACT OR DIRECT PATTERNS

| Raw Pattern | Canonical |
|---|---|
| `OK`, `OK IN USE`, `OK + SCREEN`, `0K` | `ACTIVE` or `READY_DISPATCH` by employee context |
| `READY FOR DISPATCH`, `READY FOR DESP`, `READY FOR DESPETCH` | `READY_DISPATCH` |
| `READY FOR DISPATCH AFTER CLEARANCE` | `PENDING_CLEARANCE` |
| `IN TRANSIT`, `SHIPPED FROM AMD OFFICE`, `SHIPPED TO ALTER DOMAS OFFICE` | `IN_TRANSIT` |
| `SHIP TO ZEN`, `SEND TO ZEN FOR REPAIR`, `TRANSFER TO ZEN`, `TO SHIP ZEN ...` | `AT_REPAIR` |
| `NEED TO REPAIR`, `NOT WORKING`, `UNDER PROCESS FOR REPAIR`, `REPAIR IN AMD` | `REPAIR_PENDING` |
| `AT ZEN ...` | `AT_REPAIR` |
| `SALE`, `SOLD`, `TESSELL -SOLD/*` | `SOLD` |
| `LOST` | `LOST` |
| `... HOLD`, `DO NOT TRANSFER NOW`, `DISCUSS FOR PICK UP` | `HOLD` |
| `TESSELL LAPTOP`, `TESSELL - LAPTOP`, `INTUITIVE .CLOUD INDIA` | `CLIENT_ASSIGNED` |

---

## LIVE WORKBOOK EXAMPLES

| Raw Value | Canonical | Notes |
|---|---|---|
| `READY For Dispatch after clearance` | `PENDING_CLEARANCE` | approval gate |
| `TO SHIP ZEN FOR REPAIR # 27/9` | `AT_REPAIR` | repair dispatch |
| `AT ZEN AND SALE/use spair parts` | `AT_REPAIR` | still physically at ZEN |
| `TO BE DESP.TO ZEN AND SALE` | `SOLD` or sale-linked disposition | status plus disposition record |
| `HOME`, `PJ`, `BARODA`, `KIRAN`, `?` | `HOLD` | manual review required |

---

## MANUAL REVIEW TRIGGERS

- Unknown free-text status
- Conflicting canonical sheet statuses for the same asset
- Placeholder or location-like status values:
  - `HOME`
  - `PJ`
  - `BARODA`
  - `KIRAN`
  - `?`

---

## IMPLEMENTATION LOCATION

The only implementation source of truth is:

```text
src/lib/import/status-map.ts
```
