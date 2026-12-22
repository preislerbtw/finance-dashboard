# Architecture

Finance Dashboard is made of three parts that talk over HTTP, plus a PostgreSQL database and a scheduled job.

```text
                    ┌────────────────────────┐
   Browser ───────▶ │  Frontend (React/Vite) │
                    └───────────┬────────────┘
                 /api/*         │          /scan/*
              ┌─────────────────┴───────────────┐
              ▼                                 ▼
   ┌─────────────────────┐          ┌──────────────────────┐
   │ Backend (Express)   │          │ Scanner (FastAPI)    │
   │ REST API + e-mail   │          │ receipt → Gemini     │
   └──────┬────────┬─────┘          └──────────────────────┘
          │        │
          ▼        ▼
   PostgreSQL   Resend (e-mail)

   GitHub Actions ──(daily, 28th–31st)──▶ POST /api/cron/monthly-report
```

In production, the frontend on Vercel forwards `/api/*` and `/scan/*` to the backend and the scanner through the rewrites in `frontend/vercel.json`. In development, Vite does the same with its dev proxy (`frontend/vite.config.ts`).

## Frontend (`frontend/`)

React, TypeScript, Vite and Tailwind CSS.

| Folder | Content |
| :--- | :--- |
| `src/pages/` | One file per screen: Dashboard, Transações, Categorias, Planejamento, Relatórios, DetailsMonth, Login, Register, ForgotPassword, ResetPassword |
| `src/components/` | Reusable pieces (modals, cards, charts, `ReportHistory`, `ProtectedRoute`) |
| `src/context/` | `AuthContext` (session) and `ThemeContext` (light/dark) |
| `src/lib/` | API client (`api.ts`), `useFetch`, formatting helpers, CSV/OFX parsing (`importers.ts`), receipt upload (`scan.ts`) |
| `src/sw.ts` + `public/manifest.webmanifest` | PWA: installable app with a service worker |

Routing is done with React Router. Public routes (`/login`, `/cadastro`, `/esqueci-senha`) redirect logged-in users away, and everything else sits behind `ProtectedRoute`. `/redefinir-senha` is outside both so the email link always works.

## Backend (`backend/`)

Express and TypeScript, with Zod validating every input.

```text
src/
├── routes/          # All endpoints (routes/index.ts)
├── services/        # Business rules (auth, transactions, budgets, goals, CSV, password, report, email)
├── repositories/    # Data access: interfaces + postgres + memory implementations
├── middleware/      # JWT auth, rate limiting, error handler
├── schemas/         # Zod schemas
└── config/env.ts    # Environment variables
db/                  # schema.sql, migrate.ts, pool.ts
tests/               # Vitest
```

The code is split in layers: **routes** receive requests and validate them, **services** hold the rules, and **repositories** talk to the database. Services only depend on the repository *interfaces*, so the app runs on PostgreSQL (when `DATABASE_URL` is set) or on an in-memory store (when it is empty), which is also what the tests use.

### Decisions worth knowing

- **Money is stored in cents** (integers) to avoid floating-point errors. The frontend converts only when displaying.
- **Sessions** are JWTs that last 7 days, signed with `JWT_SECRET`.
- **Password recovery needs no extra table.** The reset token is signed with `JWT_SECRET` plus the user's current password hash, so it expires in 30 minutes and stops working as soon as the password changes.
- **Rate limiting** protects login, registration and password recovery (see [api.md](api.md)).
- **Reports are calculated, not stored.** The monthly report and the history are computed from transactions, so editing an old transaction updates its month.
- **The scheduler is external.** A free Render instance sleeps, so a cron inside the server would not run reliably. GitHub Actions calls a protected endpoint instead, and the e-mail is sent with an idempotency key so retries never duplicate it.

## Scanner (`scanner/`)

A small FastAPI service. It receives a receipt photo, sends it to Google Gemini with a fixed response schema, and returns the store, date, total (in cents), items and a suggested category. It validates the **same JWT** issued by the backend, so it needs the same `JWT_SECRET`. It saves nothing: the user reviews the data in the app, and the backend stores the transaction.

## Database

PostgreSQL 16. The schema is in `backend/db/schema.sql` and is applied with `npm run db:migrate`.

```text
users ─┬─< categories ─┬─< transactions
       │               └─< budgets
       ├─< goals
       └── settings (1 row per user)
```

| Table | Purpose |
| :--- | :--- |
| `users` | Accounts (name, email, password hash) |
| `categories` | Income or expense categories with a color |
| `transactions` | Amount in cents, date, description, paid flag |
| `budgets` | Spending limit per category (one per user and category) |
| `goals` | Savings goals with target, current amount and deadline |
| `settings` | Overall monthly spending limit |

All user data is deleted with the user (`ON DELETE CASCADE`), except that a category in use by transactions cannot be deleted.