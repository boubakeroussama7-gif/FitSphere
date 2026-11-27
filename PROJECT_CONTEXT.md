# FitSphere — Project Context

## 1. Project Overview

**Project Name:** FitSphere

**Project Type:** Web-based Gym Management Platform (university gym)

FitSphere manages the main operations of a gym: members, trainers, membership plans, subscriptions, fitness classes, class bookings and manual (in-person) payments.

The platform has three user roles:

- **Visitor:** Explores public gym information, trainers, membership plans, and the class schedule.
- **Member:** Logs in, views subscription information, browses classes, books and cancels their own seats, edits permitted profile fields.
- **Administrator:** Manages members, trainers, plans, subscriptions, classes, manual payments, and bookings.

The goal is a simple, reliable, maintainable platform — deployable from one GitHub repository to Vercel with nothing to operate.

## 2. Technology Stack

### Frontend
- React 18, JavaScript (not TypeScript), Vite 6, React Router 6, vanilla CSS, Fetch API.

### Backend (API)
- Node.js 20+ ES modules, running as **one Vercel Serverless Function** (`api/index.js`).
- `pg` (node-postgres) with parameterised queries and explicit transactions; `bcryptjs` for password hashing.
- No framework, no ORM.

### Database
- PostgreSQL 14+ (managed in production: Neon via the Vercel Marketplace, Vercel Postgres, or Supabase).
- 7 business tables: `users`, `trainers`, `membership_plans`, `subscriptions`, `gym_classes`, `bookings`, `payments` — plus `sessions` for server-side login sessions.
- Foreign keys (`ON DELETE RESTRICT`), `CHECK` constraints, transactions, `SELECT … FOR UPDATE` row locking.
- Schema and demo seed are applied automatically on first start (`api/_lib/migrate.js`).

### Authentication
- Server-side HTTP sessions (`sessions` table) referenced by an `HttpOnly`, `SameSite=Lax`, `Secure` cookie.
- Role-based authorization (`PUBLIC`, `AUTH`, `MEMBER`, `ADMIN`) enforced in the API before any handler runs.
- Frontend and API share one origin: no CORS; the client still sends `credentials: "include"`.

> **Stack history:** the project was specified for Java 17 Servlets / Tomcat / MySQL. It was re-platformed in v1.0 to the stack above so the entire application deploys to Vercel from GitHub. Every functional requirement, business rule, endpoint and table from the original specification is preserved.

## 3. Project Structure

```text
fitsphere/
├── README.md                  Setup, deployment and usage guide
├── PROJECT_CONTEXT.md         This file — central source of truth
├── AGENTS.md                  Rules for AI agents and developers (root)
├── package.json               Scripts and dependencies (one package for web + API)
├── vercel.json                Rewrites (/api → function, SPA fallback), caching, function config
├── vite.config.js             Dev server (:3000, /api proxy → :8080) and build settings
├── index.html                 SPA shell
├── .env.example               Environment template (DATABASE_URL, GYM_TIMEZONE, …)
├── .github/workflows/ci.yml   Build check on every push / pull request
│
├── api/                       Serverless API
│   ├── AGENTS.md
│   ├── index.js               Entry point and dispatcher
│   └── _lib/                  db, migrate, session, router, http, validate, time, routes/*
│
├── src/                       React application
│   ├── AGENTS.md
│   ├── main.jsx, App.jsx
│   ├── styles/index.css       Design tokens and all styles
│   ├── services/              API client modules
│   ├── context/               AuthContext, ToastContext
│   ├── routes/                ProtectedRoute, ScrollToTop
│   ├── hooks/, utils/
│   ├── components/{common,layout}/
│   └── features/{visitor,admin,member}/
│
├── database/
│   ├── schema.sql             Idempotent PostgreSQL DDL (7 tables + sessions, indexes)
│   └── seed.sql               Demo data (admin, members, trainers, plans, classes, bookings)
│
├── scripts/
│   ├── dev.js                 `npm run dev` — API + Vite together
│   ├── dev-server.js          Local HTTP wrapper around api/index.js (:8080)
│   ├── migrate.js             `npm run db:migrate`
│   └── test/run.js            `npm run test:api` — 112 integration checks
│
└── docs/
    ├── PROJECT_REQUIREMENTS.md
    ├── DATABASE_SCHEMA.md
    ├── ARCHITECTURE.md
    ├── API_CONTRACT.md
    ├── DEVELOPMENT_WORKFLOW.md
    └── TASKS.md
```

## 4. User Roles

### Visitor
- Explore the homepage (live "Next up" board), trainers, membership plans and the public class schedule.
- Access the login page. No self-registration.

### Member
- Log in and log out.
- View the dashboard (membership card, upcoming bookings) and profile.
- Edit permitted profile fields: `fullName`, `phone`; change password via the dedicated endpoint (administrators can change their own password too).
- Cannot edit `email`, `role`, or `accountStatus`.
- View subscription details, validity and history.
- Browse upcoming classes; book and cancel their own bookings; view complete booking history.

### Administrator
- Overview dashboard (active members, valid subscriptions, scheduled classes, active bookings, expiring soon).
- Create members with the unified 3-in-1 workflow (account + initial subscription + payment).
- Manage members (edit, activate/deactivate, detail view with subscriptions, payments and bookings).
- Manage trainers and plans (CRUD with soft delete).
- Record subscription renewals (subscription + payment) and cancel subscriptions.
- Read-only payment audit log.
- Manage classes (create, edit, cancel, complete, view roster, release seats).
- Booking oversight with filters and cancellation.

## 5. Important Business Rules

1. **No Self-Registration:** only administrators create member accounts.
2. **Payment Before Account:** an account is created only after payment is received and verified physically at the gym.
3. **Unified Account Creation Workflow:** `POST /users` creates `users`, `subscriptions` and `payments` in one transaction; the initial subscription and payment are **mandatory**.
4. **Immediate Member Login:** members log in right away; no forced password change on first login.
5. **Separate Entities:** accounts, subscriptions and payments are distinct; each subscription has at most one payment (`UNIQUE`).
6. **Subscription Renewal:** `POST /subscriptions` creates a new subscription + payment for an existing member.
7. **History Preservation:** previous subscriptions, payments and bookings are never deleted.
8. **Soft Delete Policy:** members → `account_status = 'INACTIVE'`; trainers/plans → `is_active = FALSE`. No physical `DELETE` of referenced rows.
9. **No Automatic Account Deletion:** expiry never deletes or disables an account; expired members can still log in.
10. **Dynamic Subscription Validity:** no cron. Valid ⇔ `status = 'ACTIVE' AND today BETWEEN start_date AND end_date`, where "today" is the gym's local date (`GYM_TIMEZONE`).
11. **Class Booking Eligibility:** valid subscription AND class `SCHEDULED` with a start date/time in the future.
12. **Booking History & Concurrency:** no unique `(user_id, class_id)` constraint; a re-booking inserts a new row. The API locks the class row (`FOR UPDATE`) first, then checks subscription, bookability, duplicate active booking and capacity, then inserts — all in one transaction.
13. **Member Cancellation:** members cancel only their own bookings, only before the class starts; cancellation sets `CANCELLED` and frees the seat. Administrators can cancel any booking at any time.
14. **In-Person Payments Only:** no online payments, no card data. Payment rows are created only inside member creation and renewal; there is no `POST /payments`.

## 6. Team Organization

Role-Based Full-Stack Ownership (kept as the maintenance map):

| Team member | Main responsibility |
|---|---|
| Developer 1 | Visitor / Public features (frontend + public API routes) |
| Developer 2 | Administrator features (frontend + admin API routes) |
| Developer 3 | Member features (frontend + member API routes) + exclusive database owner (`schema.sql`, `seed.sql`, `api/_lib/db.js`, `api/_lib/migrate.js`) |

Shared: authentication (`routes/auth.js`, `session.js`, `router.js`), shared helpers (`http.js`, `validate.js`, `time.js`), base API client (`src/services/api.js`), `AuthContext`, `ProtectedRoute`, common components, API contract, testing.

## 7. Architecture Principles

- **Frontend:** components organised by role (`features/visitor|admin|member`) plus `components/common`; centralised API client; lazy-loaded dashboards; route guards.
- **API:** one entry point, a declarative route table with access levels, thin handlers over parameterised SQL, explicit transactions, standard error envelope.
- **Database:** PostgreSQL with constraints that mirror the business rules, idempotent schema, automatic bootstrap.

## 8. Technical Restrictions

- No Spring Boot, no JSP, no Java application server, no MySQL, no MongoDB.
- No TypeScript in the frontend.
- No JWT (sessions only).
- No online payment gateway.
- No long-running process or in-memory state between requests (serverless).
- No third-party UI frameworks or ORMs.

## 9. Security and Configuration

- BCrypt password hashing (cost 10); hashes are never returned or logged.
- Role-based authorization enforced server-side on every protected route; ownership checks for member resources.
- Configuration via environment variables only: `DATABASE_URL` (required), `GYM_TIMEZONE`, `DATABASE_SSL`, `SKIP_SEED`.
- `.env` is git-ignored; `.env.example` documents every variable.
- Request bodies are size-limited (64 KB); responses are `Cache-Control: no-store`.

## 10. Current Status

**v1.0 — complete.** All phases of `docs/TASKS.md` are implemented. The API is covered by `scripts/test/run.js` (112 checks, including concurrency on the last seat). The frontend builds cleanly and has been exercised end-to-end for all three roles on desktop and mobile widths.

## 11. Documentation Reference

| Document | Purpose |
|---|---|
| `README.md` | Setup, local development, deployment to Vercel, demo accounts |
| `docs/PROJECT_REQUIREMENTS.md` | Functional and non-functional requirements |
| `docs/DATABASE_SCHEMA.md` | Tables, fields, constraints, transactions |
| `docs/ARCHITECTURE.md` | Frontend / API / database architecture and workflows |
| `docs/API_CONTRACT.md` | Endpoints, payloads, error codes, authorization matrix |
| `docs/DEVELOPMENT_WORKFLOW.md` | Git workflow, PR rules, shared-file coordination |
| `docs/TASKS.md` | Phased task breakdown and status |
