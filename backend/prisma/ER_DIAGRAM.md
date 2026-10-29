# RecoverAI — Entity-Relationship Diagram

This document explains the schema in `prisma/schema.prisma`: how the
entities relate, why each relationship has the cardinality it has, and
the indexing strategy behind it.

## Diagram

```mermaid
erDiagram
    MERCHANT ||--o{ CUSTOMER : "has"
    MERCHANT ||--o{ TRANSACTION : "has"
    MERCHANT ||--o{ RECOVERY_CASE : "has"
    MERCHANT ||--|| AGENT_POLICY : "configures"

    CUSTOMER ||--o{ TRANSACTION : "makes"
    CUSTOMER ||--o{ RECOVERY_CASE : "is subject of"

    TRANSACTION ||--o| RECOVERY_CASE : "may open"

    RECOVERY_CASE ||--o{ RECOVERY_ACTION : "attempts"
    RECOVERY_CASE ||--o{ AGENT_DECISION : "reasoned via"
    RECOVERY_CASE ||--o{ AUDIT_LOG : "records"

    MERCHANT {
        string id PK
        string name
        string email
        datetime createdAt
        datetime updatedAt
    }
    CUSTOMER {
        string id PK
        string merchantId FK
        string name
        string email
        string phone
        enum segment
        int totalPayments
        int successfulPayments
        int failedPayments
        decimal averageOrderValue
        datetime createdAt
    }
    TRANSACTION {
        string id PK
        string merchantId FK
        string customerId FK
        decimal amount
        string currency
        enum status
        enum issueType
        string razorpayPaymentId
        string razorpayOrderId
        string failureReason
        int retryCount
        datetime createdAt
        datetime updatedAt
    }
    RECOVERY_CASE {
        string id PK
        string merchantId FK
        string customerId FK
        string transactionId FK "unique"
        decimal amount
        enum status
        int riskScore "0-100, not a probability"
        int estimatedRecoveryProbability "0-100"
        enum recommendedAction
        enum issueType
        datetime createdAt
        datetime updatedAt
    }
    RECOVERY_ACTION {
        string id PK
        string recoveryCaseId FK
        enum actionType
        enum status
        string reason
        datetime executedAt
    }
    AGENT_DECISION {
        string id PK
        string recoveryCaseId FK
        enum recommendation
        int confidence "0-100"
        string reasoning
        datetime createdAt
    }
    AGENT_POLICY {
        string id PK
        string merchantId FK "unique"
        int maxRetries
        int maxReminders
        decimal maxAutoRecoveryAmount
        decimal approvalThreshold
        int stopAfterFailures
        boolean humanApprovalRequired
    }
    AUDIT_LOG {
        string id PK
        string recoveryCaseId FK
        enum actor
        string action
        string result
        decimal amount
        json metadata
        datetime createdAt
    }
```

## Why each relationship is shaped the way it is

**Merchant → Customer, Transaction, RecoveryCase (1:many).**
A merchant owns all of its customers, transactions, and recovery cases.
Every one of those three tables carries a `merchantId` foreign key, and
every merchant-scoped query in the product (the whole dashboard) filters
by it — hence it's the first column indexed on each.

**Merchant → AgentPolicy (1:1).**
The Agent Policies page (Phase 6) shows one active guardrail
configuration per merchant, not a list. `AgentPolicy.merchantId` is
`@unique`, which is what turns an otherwise ordinary 1:many foreign key
into a 1:1 relationship in Prisma — Postgres enforces it with a unique
constraint. The brief's field list for `AgentPolicy` didn't include an
`id`, but one was added anyway for consistency with every other table
and to keep a stable primary key independent of the natural key.

**Customer → Transaction, RecoveryCase (1:many).**
A customer can make many transactions and be the subject of many
recovery cases over time (the `previousFailures` / `successfulPayments`
counters on `Customer` are maintained by summarizing this history —
denormalized on the customer row for fast dashboard reads, since
recomputing them from `Transaction` on every page load would be
wasteful).

**Transaction → RecoveryCase (1:1, optional).**
Not every transaction spawns a recovery case — only failed, abandoned,
or overdue ones do. `RecoveryCase.transactionId` is `@unique`, so a
transaction has *at most* one recovery case, and the relation on
`Transaction` (`recoveryCase RecoveryCase?`) is optional in both
directions.

**RecoveryCase → RecoveryAction, AgentDecision, AuditLog (1:many).**
This is the operational core of the product. A single case accumulates:

- Multiple `RecoveryAction` rows as RecoverAI (or a human) attempts
  retries, sends payment links/reminders, or escalates — one row per
  attempt, so the retry history is a first-class, queryable log rather
  than a counter.
- Multiple `AgentDecision` rows, one per time the AI re-evaluates the
  case and produces a recommendation + confidence + reasoning (the
  Phase 5 "AI Diagnosis" panel reads the latest of these).
- Multiple `AuditLog` rows, one per state-changing event in the case's
  life — this is what powers the Phase 6 Audit Trail table and detail
  drawer directly; `actor`, `action`, `result`, `amount`, and
  `metadata` map 1:1 onto that UI's fields, with `reason` /
  `transactionId` / `policy checks` shown in the drawer coming from
  `AuditLog.metadata` (a `Json` column) rather than dedicated columns,
  since that content varies by action type and doesn't need to be
  queried or indexed on its own.

## Design decisions worth calling out

- **IDs are `cuid()` strings**, not auto-increment integers. They're
  generated client-side (no round-trip to the DB needed), sortable by
  creation time, and don't leak row counts the way sequential IDs do.
- **Money is `Decimal(12, 2)`, never `Float`.** Floating point cannot
  represent currency exactly; every amount field (`Transaction.amount`,
  `RecoveryCase.amount`, `AgentPolicy.maxAutoRecoveryAmount`,
  `AgentPolicy.approvalThreshold`, `AuditLog.amount`,
  `Customer.averageOrderValue`) uses `Decimal` so arithmetic and
  comparisons (e.g. "is this above the ₹5,000 threshold?") are exact.
- **Every "status-like" value is a real Prisma `enum`**, not a plain
  `String` — `TransactionStatus`, `IssueType`, `RecoveryCaseStatus`,
  `RecommendedActionType`, `RecoveryActionType`, `RecoveryActionStatus`,
  `CustomerSegment`, and `AuditActor`. Postgres enforces these at the
  database level (`CREATE TYPE ... AS ENUM`), so an invalid status can
  never be written, and application code gets exhaustive-switch safety.
- **`riskScore` and `estimatedRecoveryProbability` are separate `Int`
  columns**, both 0-100, intentionally not conflated — this mirrors the
  Phase 4/5 UI requirement that risk score must never be described as a
  probability. The distinction is preserved at the schema level with a
  doc-comment on each field, since Prisma doesn't have a native
  `CHECK (value BETWEEN 0 AND 100)` construct; enforcing that numeric
  range at the database layer would need a raw SQL migration (see
  "Suggested follow-ups" below).
- **`onDelete: Cascade` everywhere.** Deleting a merchant should delete
  everything scoped to it; deleting a recovery case should delete its
  actions/decisions/audit trail. This keeps the database consistent
  without requiring application code to orchestrate multi-table
  deletes.
- **Table names are explicitly mapped** (`@@map("recovery_cases")`,
  etc.) to conventional `snake_case` plural table names, while Prisma
  model names stay `PascalCase` singular — the idiomatic split between
  "how Prisma code refers to it" and "what the SQL table is actually
  called."

## Suggested follow-ups (not implemented in this phase)

- A raw-SQL migration adding
  `CHECK (risk_score BETWEEN 0 AND 100)` and
  `CHECK (estimated_recovery_probability BETWEEN 0 AND 100)` on
  `recovery_cases`, and similarly for `AgentDecision.confidence`, for
  database-level range enforcement beyond what Prisma's schema
  language expresses natively.
- A partial unique index or application-level lock to guarantee only
  one *open* recovery case exists per transaction if that transaction
  is retried and fails again later (currently enforced only as "at
  most one recovery case, ever" via the unique `transactionId`).
