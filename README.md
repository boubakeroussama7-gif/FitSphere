# FitSphere — University Gym Management Platform

FitSphere is a web platform for a university gym: public information for visitors, class booking for members, and a complete back office for staff — members, subscriptions, in-person payments, trainers, plans, classes and bookings.

It is a single repository that deploys to **Vercel** in a few clicks: a React frontend, a Node.js serverless API and a managed PostgreSQL database. There is no server to run and nothing to configure by hand — the database schema and demo data are created automatically on first start.

---

## Table of Contents

1. [Features by role](#1-features-by-role)
2. [Technology stack](#2-technology-stack)
3. [Project structure](#3-project-structure)
4. [Deploy to Vercel (recommended)](#4-deploy-to-vercel-recommended)
5. [Demo accounts](#5-demo-accounts)
6. [Run locally](#6-run-locally)
7. [Environment variables](#7-environment-variables)
8. [Testing](#8-testing)
9. [How the important parts work](#9-how-the-important-parts-work)
10. [Team workflow](#10-team-workflow)
11. [Documentation](#11-documentation)

---

## 1. Features by role

### Visitor (no login)
- Homepage with a **live "Next up" board** of upcoming classes and seats left.
- Full class schedule grouped by day, trainers directory, membership plans.
- Login page. There is **no self-registration**: accounts are created by staff after payment at the reception desk.

### Member
- Dashboard: membership card (plan, validity, days left) and upcoming bookings.
- Classes: book a seat in any upcoming session, cancel before it starts; seat counts update live.
- My bookings (upcoming / history), my subscription (current + history), my profile (name, phone, password).

### Administrator
- Overview: active members, valid subscriptions, scheduled classes, active bookings, subscriptions expiring within 7 days.
- **New member in one step**: account + initial subscription + payment, written atomically.
- Members: search, filter, edit, activate/deactivate (soft delete), detail view with subscriptions, payments and bookings, renewal.
- Subscriptions: list, filters, record renewals, cancel. Payments: read-only audit ledger.
- Classes: schedule, edit, cancel, complete, roster with seat release. Bookings: oversight with filters and cancellation.
- Trainers and plans: full CRUD with soft delete. My account: change password.

---

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, vanilla CSS, Fetch API (JavaScript, no TypeScript) |
| API | Node.js 20+, one Vercel Serverless Function (`api/index.js`), `pg`, `bcryptjs` — no framework, no ORM |
| Database | PostgreSQL 14+ (Neon / Vercel Postgres / Supabase in production, any Postgres locally) |
| Auth | Server-side sessions (`sessions` table) + `HttpOnly` cookie, BCrypt password hashes |
| Hosting | Vercel (static frontend + serverless API on one domain) |

> The project was originally specified for Java Servlets / Tomcat / MySQL. It was re-platformed so the whole application can be deployed from GitHub to Vercel with no server to operate. All requirements, business rules, endpoints and tables are preserved — see `docs/`.

---

## 3. Project structure

```text
fitsphere/
├── api/                  Serverless API (index.js + _lib/: db, session, router, routes/*)
├── src/                  React app (features/visitor|admin|member, components, services, styles)
├── database/             schema.sql (idempotent DDL) and seed.sql (demo data)
├── docs/                 Requirements, schema, architecture, API contract, workflow, tasks
├── scripts/              Local dev runner, local API server, migrate, integration tests
├── public/               Static assets (favicon)
├── index.html            SPA shell
├── vercel.json           Rewrites (/api → function, SPA fallback), caching, function settings
├── vite.config.js        Dev server on :3000 with /api proxied to :8080
├── package.json          One package for web + API
├── .env.example          Environment template
└── .github/workflows/    CI: build check on every push and pull request
```

---

## 4. Deploy to Vercel (recommended)

You need a GitHub account and a Vercel account (free Hobby plan is enough). Total time: about five minutes.

### Step 1 — Put the code on GitHub

Create a new, empty repository on GitHub (e.g. `fitsphere`), then from this folder:

```bash
git init
git add .
git commit -m "feat: FitSphere v1.0"
git branch -M main
git remote add origin https://github.com/<your-username>/fitsphere.git
git push -u origin main
```

(Or use GitHub Desktop / "Upload files" on github.com — any method works.)

### Step 2 — Import the repository in Vercel

1. Go to <https://vercel.com/new>, pick the `fitsphere` repository, click **Import**.
2. Vercel detects **Vite** automatically (the settings in `vercel.json` are used). Leave everything as it is.
3. Click **Deploy**. The first deployment will show the site, but the API will report a missing database until step 3 — that is expected.

### Step 3 — Add the database (one click)

1. In the Vercel project, open the **Storage** tab → **Create Database** → choose **Neon** (Serverless Postgres) → accept the free plan → **Connect** it to the project (keep "All environments" selected).
2. Vercel now injects `DATABASE_URL` (and `POSTGRES_URL`) into the project.
3. Open **Deployments** → the latest deployment → **⋯ → Redeploy** so the function picks up the new variable.

That's it. On the first request the API creates the tables from `database/schema.sql` and loads the demo data from `database/seed.sql`. Open your `https://<project>.vercel.app` URL and log in with a demo account.

> Any other PostgreSQL provider works too (Supabase, Railway, Render…): paste its connection string as `DATABASE_URL` under **Settings → Environment Variables** and redeploy.

### Step 4 — First things to do in the app

1. Log in as the administrator and change the password (**Administration → My account**).
2. Replace the demo trainers, plans and classes with yours (Members can be deactivated, not deleted).
3. Optional: set `GYM_TIMEZONE` if the gym is not in `Africa/Tunis` (see §7).

From now on every push to `main` deploys automatically; pull requests get preview URLs.

---

## 5. Demo accounts

Created by `database/seed.sql` on an empty database. Change the administrator password after the first login.

| Role | Email | Password | Notes |
|---|---|---|---|
| Administrator | `admin@fitsphere.com` | `Admin123!` | Full back office |
| Member | `amira@fitsphere.com` | `Member123!` | Active Quarterly subscription, has bookings |
| Member | `youssef@fitsphere.com` | `Member123!` | Active Monthly subscription |
| Member | `salma@fitsphere.com` | `Member123!` | Expired subscription (cannot book until renewed) |
| Member | `karim@fitsphere.com` | `Member123!` | Deactivated account (cannot log in) |

Seeded classes are dated relative to the day the seed runs, so the schedule is always populated.

---

## 6. Run locally

Requirements: **Node.js 20+** and a local **PostgreSQL** (or any connection string you can reach).

```bash
# 1. Install dependencies
npm install

# 2. Configure the database connection
cp .env.example .env          # then edit DATABASE_URL
#    e.g. DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fitsphere
#    (create the empty database first: createdb fitsphere)

# 3. Start everything (API on http://localhost:8080, web on http://localhost:3000)
npm run dev
```

Open <http://localhost:3000>. The API creates and seeds the schema on its first request. Useful scripts:

| Script | What it does |
|---|---|
| `npm run dev` | API + Vite dev server together |
| `npm run dev:web` / `npm run dev:api` | Each one separately |
| `npm run build` | Production build into `dist/` (what Vercel runs) |
| `npm run preview` | Serve the production build locally |
| `npm run db:migrate` | Create the schema (and seed if empty) without starting the API |
| `npm run test:api` | Integration tests against a running API (see §8) |

> On Windows, `npm run dev` works in PowerShell, cmd and Git Bash.

---

## 7. Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **yes** | — | PostgreSQL connection string. `POSTGRES_URL` is accepted as an alias (what the Vercel/Neon integration sets). |
| `GYM_TIMEZONE` | no | `Africa/Tunis` | IANA time zone used for "today" and "now" in subscription validity and class bookability. |
| `DATABASE_SSL` | no | auto | `no-verify` for providers without a public CA, `disable` to turn TLS off (local only). |
| `SKIP_SEED` | no | `false` | `true` to create the schema without demo data. |
| `PORT` | no | `8080` | Local API server port. |
| `VITE_API_BASE_URL` | no | `/api` | Only if the API is hosted on another origin (then CORS must be added). |

Never commit `.env`. On Vercel, variables live under **Settings → Environment Variables**.

---

## 8. Testing

`scripts/test/run.js` exercises every endpoint in `docs/API_CONTRACT.md` — authentication and authorization matrix, validation, the 3-in-1 member creation and its rollbacks, renewals, soft deletes, session revocation, and the booking engine under concurrency (three members racing for one seat, eight simultaneous requests from one member). 114 checks.

```bash
# needs a FRESHLY SEEDED database
dropdb fitsphere && createdb fitsphere     # or any equivalent reset
npm run dev:api                            # terminal 1
npm run test:api                           # terminal 2  (API_URL defaults to http://localhost:8080/api)
```

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs `npm run build` on every push and pull request, so a broken frontend never reaches `main`.

---

## 9. How the important parts work

- **Payments are in person.** There is no `POST /payments`. Payment rows are created only inside *New member* (`POST /users`) and *Renewal* (`POST /subscriptions`), in the same database transaction as the subscription. If anything fails, nothing is written.
- **Subscription validity is computed, never stored.** A subscription is valid when `status = 'ACTIVE'` and today (gym time zone) is between `start_date` and `end_date`. Expired members keep their account and can still log in; they just can't book.
- **Booking is race-safe.** `POST /bookings` locks the class row (`SELECT … FOR UPDATE`), then checks subscription → bookability → duplicate active booking → capacity, then inserts, all in one transaction. Cancelled bookings stay as history; a re-booking inserts a new row.
- **Soft delete everywhere.** Members become `INACTIVE`, trainers and plans `is_active = FALSE`, bookings `CANCELLED`. History is never destroyed.
- **Sessions survive serverless.** Login stores a hashed random token in the `sessions` table and sets an `HttpOnly` cookie; logout or deactivation deletes the rows. Same origin for web and API means no CORS and a first-party cookie.
- **Zero-touch database.** On the first request of a new function instance the API takes an advisory lock, creates missing tables and seeds an empty database. Re-running is safe.
- **Light on the network.** Visitors load one small bundle; admin and member areas are separate lazy chunks; assets are immutable and CDN-cached; the API returns compact JSON with no wrappers.

---

## 10. Team workflow

Role-Based Full-Stack Ownership: Developer 1 — visitor/public, Developer 2 — administrator, Developer 3 — member + database. Feature branches off `development`, PRs reviewed before merge, `main` deploys to production. Full rules in [`docs/DEVELOPMENT_WORKFLOW.md`](docs/DEVELOPMENT_WORKFLOW.md); guidelines for AI agents in [`AGENTS.md`](AGENTS.md), [`api/AGENTS.md`](api/AGENTS.md) and [`src/AGENTS.md`](src/AGENTS.md).

---

## 11. Documentation

- [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) — overview, stack, business rules, status.
- [`docs/PROJECT_REQUIREMENTS.md`](docs/PROJECT_REQUIREMENTS.md) — functional and non-functional requirements.
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — tables, constraints, indexes, transactions.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — frontend, API and database architecture; request lifecycle; workflows.
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — every endpoint, payload, error code and the authorization matrix.
- [`docs/DEVELOPMENT_WORKFLOW.md`](docs/DEVELOPMENT_WORKFLOW.md) — Git workflow, PR checklist, shared-file coordination.
- [`docs/TASKS.md`](docs/TASKS.md) — phased task breakdown (all phases complete in v1.0).
