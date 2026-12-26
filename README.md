# RecoverAI

AI Revenue Recovery Control Tower for Razorpay merchants — detect
revenue at risk, diagnose why, recommend a bounded recovery action,
execute it through Razorpay Test Mode, verify the result, and record
an audit trail.

This repository currently has: a full merchant dashboard UI, a
PostgreSQL schema and realistic seed data via Prisma, and an Express
API with five dashboard endpoints backed by live Prisma queries. The
Overview page fetches real data from the database; every other
dashboard page (Revenue at Risk, Recovery Queue, etc.) still runs on
local frontend mock data pending its own backend phase.

## Stack

**Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React
**Backend:** Node.js, Express, TypeScript, Prisma, PostgreSQL

## Project structure

```
recoverai/
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── ui/            # Design system (Button, Card, StatusBadge, ...)
│       │   ├── overview/      # Overview-page widgets (chart, feed, tables)
│       │   ├── revenue-at-risk/
│       │   ├── case-detail/
│       │   └── audit-trail/
│       ├── pages/             # Route-level pages
│       ├── layouts/           # AppShellLayout, Sidebar, TopBar
│       ├── lib/                # api client, formatters, mock data, navigation config
│       ├── hooks/
│       └── types/
└── backend/
    ├── prisma/
    │   ├── schema.prisma       # PostgreSQL data model
    │   ├── seed.ts             # Realistic synthetic demo data generator
    │   ├── README.md           # Migration/seed commands
    │   └── ER_DIAGRAM.md       # Schema diagram + design rationale
    └── src/
        ├── routes/             # Express routers (mounted under /api)
        ├── controllers/        # Request handlers — no DB queries here
        ├── services/           # Business/DB logic, incl. the Prisma client singleton
        ├── middleware/         # requestLogger, errorHandler, notFound
        ├── utils/              # ApiError, response envelope helpers, validateRequest
        └── types/              # Shared backend TS types
```

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL (for the database — see `backend/prisma/README.md`)

## Setup

Install dependencies for both apps:

```bash
cd backend && npm install
cd ../frontend && npm install
```

Copy environment variable examples:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env.example` includes placeholders for `DATABASE_URL`,
`GEMINI_API_KEY`, and the Razorpay credentials — none of those third
parties are integrated yet, so the placeholders can stay blank for
now except `DATABASE_URL` if you want the database running.

## Running the apps

Run each in its own terminal, from the repo root.

**Backend** (starts on `http://localhost:4000`):

```bash
cd backend
npm run dev
```

**Frontend** (starts on `http://localhost:5173`):

```bash
cd frontend
npm run dev
```

The frontend dev server proxies `/api/*` requests to the backend
(configured in `frontend/vite.config.ts`), so open
`http://localhost:5173` and the header's backend status indicator
should turn green once the backend is running.

## Backend API

Every response follows one of two shapes:

```json
{ "success": true, "data": ... }
```
```json
{ "success": false, "error": { "message": "...", "code": "..." } }
```

**Exception:** `GET /api/health` intentionally returns its own fixed,
unwrapped shape (kept exactly as originally specified, and what the
frontend's health indicator already expects):

```json
{ "status": "ok", "service": "recoverai-api" }
```

```bash
curl http://localhost:4000/api/health
```

Middleware stack (see `backend/src/app.ts`): request logging → CORS →
JSON body parsing → routes → 404 handler → centralized error handler.
Throw an `ApiError` (`backend/src/utils/ApiError.ts`) from any
controller/service to get a structured error response automatically —
Express 5 forwards thrown/rejected errors to the error handler on its
own, no manual try/catch or wrapper needed.

The only business endpoints so far are the dashboard ones below —
everything else (routing/controller/service separation, error
handling, validation via `validateRequest` + zod, and a Prisma client
singleton in `backend/src/services/db.ts`) is foundation for future
phases to build on.

### Dashboard endpoints

All under `/api/dashboard`, all backed by live Prisma queries against
Postgres (no hardcoded numbers), all accepting an optional
`?merchantId=` query param (defaults to the earliest-created merchant;
an unknown id returns a structured 404):

- `GET /dashboard/summary` — revenueAtRisk, recoveredRevenue, recoveryRate, activeCases, escalatedCases, totalTransactions
- `GET /dashboard/revenue-chart` — daily at-risk vs. recovered totals for the last 7 days
- `GET /dashboard/risk-breakdown` — amount/case count/percentage per issue type
- `GET /dashboard/activity` — latest 10 audit log events
- `GET /dashboard/priority-cases` — highest-risk open cases, sorted by riskScore then amount (accepts `?limit=`)

See `backend/src/services/dashboardService.ts` for the exact Prisma
queries and the reasoning behind each calculation (e.g. what counts as
"at risk" vs. "active" vs. "escalated").

## Database (Prisma)

The PostgreSQL schema lives in `backend/prisma/schema.prisma`, and
`backend/prisma/seed.ts` generates a full realistic synthetic demo
dataset (one merchant, 500 customers, 5,000 transactions, ~300
recovery cases, and a matching audit trail). See
`backend/prisma/README.md` for the exact migration/seed commands and
`backend/prisma/ER_DIAGRAM.md` for the schema diagram and design
rationale. The dashboard endpoints (`/api/dashboard/*`) query this
data directly; the rest of the dashboard UI still runs on separate
frontend-local mock data.

## Type-checking and production builds

**Backend:**

```bash
cd backend
npm run typecheck   # tsc --noEmit
npm run build       # compiles to dist/
npm start           # runs the compiled server
```

**Frontend:**

```bash
cd frontend
npx tsc -b --noEmit  # type-check only
npm run build         # type-checks and builds to dist/
```

## What's intentionally NOT here yet

- Real AI-based risk detection / diagnosis (Gemini)
- Razorpay Test Mode integration
- Backend endpoints for anything beyond the Overview dashboard
  (Revenue at Risk, Recovery Queue, Customers, Transactions, etc. all
  still run on frontend-local mock data)

This project was specifically made for DEVPOST hackathon purpose.
