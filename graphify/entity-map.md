# ENTITY MAP - ITAM System
# Shared memory layer for Claude, Codex, Antigravity

## ENTITIES

### Role
```
id            UUID PK
code          VARCHAR UNIQUE
name          VARCHAR
description   TEXT NULL
is_system     BOOLEAN
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### User
```
id            UUID PK
role_id       FK -> Role
employee_id   FK -> Employee UNIQUE NULL
name          VARCHAR
email         VARCHAR UNIQUE
password_hash TEXT NULL
auth_provider VARCHAR
is_active     BOOLEAN
last_login_at TIMESTAMPTZ NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Client
```
id            UUID PK
code          VARCHAR UNIQUE
name          VARCHAR
type          ENUM INTERNAL | CLIENT | PARTNER
contact_email VARCHAR NULL
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Department
```
id            UUID PK
code          VARCHAR UNIQUE
name          VARCHAR
description   TEXT NULL
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Location
```
id            UUID PK
code          VARCHAR UNIQUE
city          VARCHAR
region        VARCHAR NULL
country       VARCHAR NULL
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Vendor
```
id            UUID PK
code          VARCHAR UNIQUE
name          VARCHAR
type          ENUM REPAIR_PARTNER | SUPPLIER | BUYER | OTHER
contact_email VARCHAR NULL
contact_phone VARCHAR NULL
notes         TEXT NULL
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Employee
```
id            UUID PK
employee_id   VARCHAR UNIQUE NULL
name          VARCHAR
client_id     FK -> Client NULL
department_id FK -> Department NULL
location_id   FK -> Location NULL
email         VARCHAR NULL
is_active     BOOLEAN
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Asset
```
id            UUID PK
lap_no        VARCHAR UNIQUE
asset_category ENUM STANDARD | OLD | INVENTORY | ALTER_DOMAS | REFURB
laptop_id     VARCHAR UNIQUE NULL
client_id     FK -> Client NULL
brand         VARCHAR NULL
model         VARCHAR NULL
cpu           VARCHAR NULL
ram           VARCHAR NULL
hdd           VARCHAR NULL
purchase_year VARCHAR NULL
warranty      VARCHAR NULL
status        ENUM ACTIVE | READY_DISPATCH | PENDING_CLEARANCE | IN_TRANSIT | AT_REPAIR | REPAIR_PENDING | HOLD | SOLD | LOST | DECOMMISSIONED | CLIENT_ASSIGNED
status_note   TEXT NULL
from_source   TEXT NULL
source_chain  JSONB NULL
accessories   JSONB NULL
monitor_screen VARCHAR NULL
monitor_no    VARCHAR NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### AssetSpecification
```
id               UUID PK
asset_id         FK -> Asset UNIQUE
cpu              VARCHAR NULL
ram              VARCHAR NULL
hdd              VARCHAR NULL
purchase_year    VARCHAR NULL
warranty         VARCHAR NULL
monitor_screen   VARCHAR NULL
monitor_no       VARCHAR NULL
operating_system VARCHAR NULL
specification_meta JSONB NULL
is_deleted       BOOLEAN
created_at       TIMESTAMPTZ
updated_at       TIMESTAMPTZ
```

### AssetAccessory
```
id            UUID PK
asset_id      FK -> Asset
type          ENUM BAG | CHARGER | MOUSE | SSD | MONITOR | HEADSET | KEYPAD | DOCK | WEBCAM | OTHER
label         VARCHAR
serial_number VARCHAR NULL
quantity      INT
status        ENUM AVAILABLE | ISSUED | RETURNED | MISSING | DAMAGED
notes         TEXT NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Assignment
```
id                UUID PK
asset_id          FK -> Asset
employee_id       FK -> Employee NULL
department_id     FK -> Department NULL
location_id       FK -> Location NULL
issue_date        DATE NULL
return_date       DATE NULL
station           VARCHAR NULL
from_source       TEXT NULL
accessories_snapshot JSONB NULL
is_active         BOOLEAN
is_deleted        BOOLEAN
return_condition  ENUM GOOD | DAMAGED | INCOMPLETE NULL
return_notes      TEXT NULL
acknowledged_at   TIMESTAMPTZ NULL
created_at        TIMESTAMPTZ
updated_at        TIMESTAMPTZ
```

### ReturnRecord
```
id                  UUID PK
asset_id            FK -> Asset
assignment_id       FK -> Assignment UNIQUE
location_id         FK -> Location NULL
return_date         DATE NULL
condition           ENUM GOOD | DAMAGED | INCOMPLETE
received_by         VARCHAR NULL
notes               TEXT NULL
missing_accessories JSONB NULL
next_status         ENUM AssetStatus
created_by          VARCHAR NULL
is_deleted          BOOLEAN
created_at          TIMESTAMPTZ
updated_at          TIMESTAMPTZ
```

### RepairJob
```
id              UUID PK
asset_id        FK -> Asset
vendor_id       FK -> Vendor NULL
location_id     FK -> Location NULL
issue_desc      TEXT
parts_expected  JSONB NULL
parts_used      TEXT NULL
tracking_number VARCHAR NULL
sent_date       DATE NULL
received_date   DATE NULL
status          ENUM OPEN | IN_PROGRESS | COMPLETED | CANNOT_REPAIR
estimated_cost  NUMERIC NULL
repair_cost     NUMERIC NULL
notes           TEXT NULL
created_by      VARCHAR NULL
is_deleted      BOOLEAN
created_at      TIMESTAMPTZ
updated_at      TIMESTAMPTZ
```

### DispositionRecord
```
id                 UUID PK
asset_id           FK -> Asset
vendor_id          FK -> Vendor NULL
type               ENUM SALE | SCRAP
effective_date     DATE NULL
buyer_name         VARCHAR NULL
amount             NUMERIC NULL
recovery_amount    NUMERIC NULL
invoice_number     VARCHAR NULL
certificate_number VARCHAR NULL
reason             TEXT NULL
notes              TEXT NULL
is_deleted         BOOLEAN
created_at         TIMESTAMPTZ
updated_at         TIMESTAMPTZ
```

### Invoice
```
id            UUID PK
asset_id      FK -> Asset UNIQUE
invoice_ref   VARCHAR NULL
basic_amount  NUMERIC NULL
other_amount  NUMERIC NULL
total_amount  NUMERIC NULL
gst_amount    NUMERIC NULL
bill_amount   NUMERIC NULL
paid_amount   NUMERIC NULL
payment_date  DATE NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### Document
```
id                  UUID PK
asset_id            FK -> Asset NULL
assignment_id       FK -> Assignment NULL
employee_id         FK -> Employee NULL
repair_id           FK -> RepairJob NULL
return_record_id    FK -> ReturnRecord NULL
disposition_id      FK -> DispositionRecord NULL
invoice_id          FK -> Invoice NULL
approval_request_id FK -> ApprovalRequest NULL
entity_type         ENUM ASSET | ASSIGNMENT | REPAIR | RETURN_RECORD | DISPOSITION | INVOICE | IMPORT_RUN | EMPLOYEE | VENDOR | APPROVAL_REQUEST
title               VARCHAR
file_name           VARCHAR
mime_type           VARCHAR NULL
storage_path        VARCHAR
metadata            JSONB NULL
is_deleted          BOOLEAN
created_at          TIMESTAMPTZ
updated_at          TIMESTAMPTZ
```

### ApprovalRequest
```
id                   UUID PK
asset_id             FK -> Asset NULL
assignment_id        FK -> Assignment NULL
requested_by_user_id FK -> User NULL
resolved_by_user_id  FK -> User NULL
type                 ENUM CLEARANCE | ASSIGNMENT | REPAIR | DISPOSITION | ACCESSORY_EXCEPTION | OTHER
status               ENUM PENDING | APPROVED | REJECTED | CANCELLED
requested_status     ENUM AssetStatus NULL
reason               TEXT NULL
decision_note        TEXT NULL
context              JSONB NULL
resolved_at          TIMESTAMPTZ NULL
is_deleted           BOOLEAN
created_at           TIMESTAMPTZ
updated_at           TIMESTAMPTZ
```

### Notification
```
id            UUID PK
user_id       FK -> User NULL
email_log_id  FK -> EmailLog UNIQUE NULL
entity_type   ENUM AuditEntityType NULL
entity_id     UUID NULL
channel       ENUM IN_APP | EMAIL
title         VARCHAR
message       TEXT
payload       JSONB NULL
status        ENUM PENDING | SENT | READ | FAILED | DISMISSED
read_at       TIMESTAMPTZ NULL
sent_at       TIMESTAMPTZ NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### EmailLog
```
id            UUID PK
user_id       FK -> User NULL
entity_type   VARCHAR
entity_id     UUID NULL
template      VARCHAR
recipient     VARCHAR
cc            JSONB NULL
payload       JSONB NULL
status        ENUM QUEUED | SENT | FAILED | SKIPPED
retry_count   INT
error_message TEXT NULL
sent_at       TIMESTAMPTZ NULL
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
```

### AuditLog
```
id            UUID PK
entity_type   ENUM ASSET | ASSET_ACCESSORY | ASSET_SPECIFICATION | EMPLOYEE | DEPARTMENT | LOCATION | VENDOR | ASSIGNMENT | REPAIR | RETURN_RECORD | DISPOSITION | INVOICE | DOCUMENT | IMPORT_RUN | EMAIL_LOG | CLIENT | ROLE | USER | APPROVAL_REQUEST | NOTIFICATION
entity_id     UUID
action        ENUM CREATE | UPDATE | UPSERT | ASSIGN | RETURN | REPAIR | REPAIR_COMPLETE | SELL | SCRAP | IMPORT | ARCHIVE | REQUEST_APPROVAL | APPROVE | REJECT | NOTIFY
changed_by    VARCHAR NULL
old_value     JSONB NULL
new_value     JSONB NULL
notes         TEXT NULL
created_at    TIMESTAMPTZ
```

### ImportRun
```
id            UUID PK
filename      VARCHAR NULL
workbook_hash CHAR(64) NULL
sheets_found  JSONB NULL
rows_parsed   INT
rows_inserted INT
rows_updated  INT
rows_skipped  INT
warnings      JSONB NULL
errors        JSONB NULL
status        ENUM PENDING | RUNNING | COMPLETE | FAILED
is_deleted    BOOLEAN
created_at    TIMESTAMPTZ
updated_at    TIMESTAMPTZ
completed_at  TIMESTAMPTZ NULL
```

## STATUS VALUES

```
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
