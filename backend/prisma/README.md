# RecoverAI — Database Setup (Prisma)

## Prerequisites

- A running PostgreSQL instance (local, Docker, or hosted).
- `backend/.env` with `DATABASE_URL` set (copy from `.env.example` and
  point it at your database).

## Commands

Run these from the `backend/` directory.

**1. Install dependencies** (already in `package.json`):

```bash
npm install
```

**2. Generate the Prisma Client** (reads `prisma/schema.prisma`, writes
generated TypeScript types/client into `node_modules`):

```bash
npm run db:generate
```

**3. Create and apply the first migration** — this is *the* migration
command for this schema:

```bash
npm run db:migrate -- --name init
```

This creates `prisma/migrations/<timestamp>_init/migration.sql`, applies
it to the database in `DATABASE_URL`, and regenerates the client.

For subsequent schema changes, repeat with a descriptive name, e.g.
`npm run db:migrate -- --name add_customer_notes`.

**4. Seed the database** (once `prisma/seed.ts` has real data — see
below):

```bash
npm run db:seed
```

**5. Browse the database visually** (optional):

```bash
npm run db:studio
```

## Seed data

`prisma/seed.ts` generates a full realistic synthetic demo dataset for
one merchant ("NovaCart"): 500 customers, 5,000 transactions, ~300
revenue-risk cases, ~200 recovery actions, ~200 AI decisions, one
guardrail policy, and 1,000+ chronological audit log entries — all
internally consistent (customer metrics are derived from their actual
transactions, case amounts come from their triggering transaction,
risk scores and recovery probabilities correlate believably with
amount/retries/age/payment history, etc.). It's idempotent: rerunning
it deletes any existing "NovaCart" merchant (cascading through every
related table) before recreating everything fresh, so it never leaves
duplicate demo merchants behind.

`AgentDecision.reasoning` text is synthetic placeholder content
written by this script for demo purposes — not output from a real AI
model.

## A note on this environment

This schema and seed script were authored and reviewed in a sandboxed
container that cannot reach `binaries.prisma.sh` (Prisma's engine
CDN) — `prisma generate` / `migrate` / `validate` / `studio` could not
be executed here, since those need a downloaded Rust engine binary and
only a short allowlist of package-registry domains is reachable from
this sandbox.

To still genuinely verify the schema and the seed logic rather than
just eyeballing them, this phase:

1. Installed PostgreSQL locally in the sandbox (`archive.ubuntu.com`
   is reachable) and hand-translated `schema.prisma` into equivalent
   raw SQL DDL, applied via `psql` — proving the schema itself is
   valid Postgres.
2. Ported `prisma/seed.ts`'s generation logic to a throwaway script
   using the `pg` driver (pure JS, no native binary needed) and ran it
   against that real database, end to end.
3. Queried the results directly: every count matched the brief's
   targets exactly (500 customers, 5,000 transactions, 300 cases, 200
   decisions, ~200-220 actions, 1,000+ audit logs), distributions
   matched the requested percentages, zero orphaned foreign keys, and
   — after two rounds of rebalancing the risk-score formula based on
   measured correlation coefficients — `riskScore` correlates
   positively with amount (r≈0.52), retry count (r≈0.44), and age
   (r≈0.42), and negatively with payment history (r≈-0.31), while
   `estimatedRecoveryProbability` correlates strongly with payment
   history (r≈0.75) — matching every correlation the brief asked for.

That verification script and its throwaway SQL file are **not** part
of this deliverable (they live outside the repo); `prisma/seed.ts`
itself was never executed by the real Prisma Client in this sandbox,
only reviewed and isolated-type-checked (see below). Run the commands
above in a normal local or CI environment (with network access and a
real Postgres instance) to generate the client, apply the migration,
and run the real `npm run db:seed` for the first time.
