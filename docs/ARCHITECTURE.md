# FitSphere — System Architecture

## 1. Architecture Overview

FitSphere is a single Vercel project with three layers:

1. **Frontend** — a React single-page application built by Vite and served as static files.
2. **API** — one Node.js serverless function (`api/index.js`) that routes every `/api/*` request.
3. **Database** — a managed PostgreSQL instance reached through a `DATABASE_URL` connection string.

The frontend talks to the API through REST-style JSON endpoints on the **same origin**, so the session cookie is first-party and no CORS configuration is needed. The API validates business rules, manages authentication and authorization, and talks to PostgreSQL with parameterised SQL and explicit transactions.

```mermaid
flowchart TD
    V[Visitor]
    M[Member]
    A[Administrator]

    V --> FE
    M --> FE
    A --> FE

    FE[React SPA<br/>Vite build, static on Vercel CDN]
    FE -->|same-origin /api/* JSON<br/>HttpOnly session cookie| BE

    BE[api/index.js<br/>Vercel Serverless Function]
    BE --> LIB[api/_lib<br/>router · session · validation · transactions]
    LIB --> DB[(PostgreSQL<br/>7 tables + sessions)]
```

### Why serverless + PostgreSQL

| Original plan | v1.0 decision | Reason |
|---|---|---|
| Java 17 Servlets on Tomcat | Node 20 serverless function on Vercel | Vercel cannot host a WAR; one repo → one click deploy, no server to run. |
| MySQL | PostgreSQL | Managed Postgres (Neon) is one click from the Vercel dashboard and injects `DATABASE_URL`. Same relational model, `FOR UPDATE` row locking and transactions. |
| In-memory `HttpSession` | `sessions` table + `HttpOnly` cookie | Functions keep no memory between requests; the table gives the same semantics (server-side, revocable on logout). |
| `CorsFilter` | none | Same-origin deployment. |

Everything the requirements demand (atomic 3-in-1 member creation, soft deletes, dynamic subscription validity, 8-step locked booking transaction) is preserved one-to-one.

## 2. Frontend Architecture

### 2.1 Technologies

React 18 · JavaScript (no TypeScript) · Vite 6 · React Router 6 · vanilla CSS · Fetch API.

### 2.2 Responsibilities

- Render the interface for the three roles and handle navigation and forms.
- Call the API through one client (`src/services/api.js`) that always sends `credentials: "include"` and turns error envelopes into `ApiError { status, code, message }`.
- Keep authentication state in `AuthContext` by asking the backend (`GET /auth/me`) on load.
- Show success and error messages (toasts, inline form errors, empty and error states).

The frontend never enforces security or business rules on its own; everything is re-checked by the API.

### 2.3 Folder Structure

```text
src/
├── main.jsx                     Entry: BrowserRouter > ToastProvider > AuthProvider > App
├── App.jsx                      Route table; dashboards are lazy-loaded chunks
├── styles/index.css             Design tokens + all component styles
├── services/                    One module per API resource (api, auth, user, trainer,
│                                plan, subscription, payment, class, booking)
├── context/                     AuthContext.jsx, ToastContext.jsx
├── routes/                      ProtectedRoute.jsx (role guard), ScrollToTop.jsx
├── hooks/                       useAsync.js (data loading), useForm.js (controlled forms)
├── utils/format.js              Date/time/money formatting helpers
├── components/
│   ├── common/                  Badge, Modal/ConfirmDialog, Field, Schedule, SeatsMeter,
│   │                            StatCard, EmptyState, Loading, Logo, Icons
│   └── layout/                  PublicLayout (header/footer), DashboardLayout (sidebar)
└── features/
    ├── visitor/pages/           Home, Classes, Trainers, Plans, Login, NotFound
    ├── admin/pages/             Dashboard, Members, Subscriptions, Payments, Classes,
    │                            Bookings, Trainers, Plans, Account (password)
    ├── admin/components/        MemberCreateModal (3-in-1), RenewModal, SearchBox
    └── member/pages/            Dashboard, Classes (booking), MyBookings, MySubscription, Profile
```

### 2.4 Performance choices

- Public pages ship in the first bundle; the admin and member areas are separate lazy chunks, so visitors never download dashboard code.
- `react`, `react-dom` and `react-router-dom` are split into a long-cached `vendor` chunk.
- No UI framework, no icon library (inline SVG), no CSS-in-JS: the whole stylesheet is one static file.
- Every list page issues one request per resource and filters/searches client-side; the booking page refreshes only the two lists that change after an action.

## 3. API Architecture

### 3.1 Technologies

Node.js 20+ (ES modules) · Vercel Serverless Functions · `pg` · `bcryptjs`. No web framework, no ORM.

### 3.2 Request lifecycle

```text
/api/<anything>  ──vercel.json rewrite──▶  api/index.js  (default export: (req, res))
   1. parse URL and method, answer OPTIONS / GET /health
   2. match the route table (api/_lib/router.js)           → 404 / 405 if nothing matches
   3. ensureDatabase()  (first request per instance: create schema + seed if empty)
   4. resolve the session cookie to a user (api/_lib/session.js)
   5. authorize(route.access, user)                         → 401 / 403
   6. parse the JSON body (size-limited), build ctx { user, params, query, body, now }
   7. run the handler; any ApiError becomes { error, message } with its status,
      anything else becomes 500 INTERNAL_SERVER_ERROR (logged server-side)
```

### 3.3 Folder Structure

```text
api/
├── index.js                     Entry point: imports route modules, dispatches requests
├── AGENTS.md                    Rules for working on the API
└── _lib/                        ("_" folders are never exposed as functions by Vercel)
    ├── db.js                    pg Pool (max 3), query(), withTransaction(), type parsers
    ├── migrate.js               Advisory-locked auto schema/seed on cold start
    ├── session.js               Create/read/destroy sessions, cookie helpers
    ├── router.js                route(method, path, access, handler), match(), authorize()
    ├── http.js                  ApiError + errors.*, sendJson, readJsonBody, parseCookies
    ├── validate.js              requireString/Email/Int/Amount/Date/Time/Enum/Password…
    ├── time.js                  gymNow() in GYM_TIMEZONE, addMonthsInclusive(), date utils
    └── routes/
        ├── auth.js              POST /auth/login · GET /auth/me · POST /auth/logout
        ├── users.js             /users/me, /users/me/password, /users (3-in-1), /users/:id…
        ├── trainers.js          /trainers…
        ├── plans.js             /plans…
        ├── subscriptions.js     /subscriptions/my, /subscriptions (renewal), …/cancel
        ├── payments.js          /payments (read-only audit)
        ├── classes.js           /classes… (isBookable, activeBookingsCount computed in SQL)
        └── bookings.js          POST /bookings (8-step locked transaction), /bookings/my, …
```

### 3.4 Conventions

- **Access levels** are declared per route: `PUBLIC`, `AUTH`, `MEMBER`, `ADMIN`. The role comes from the session, never from the request.
- **SQL only through parameters** (`$1`, `$2`…). Columns are aliased to camelCase in the SELECT list, so rows are returned as-is.
- **Time**: "today" and "now" are computed in the gym's time zone (`GYM_TIMEZONE`, default `Africa/Tunis`) and passed to SQL, so subscription validity and bookability never depend on the database server's clock.
- **Errors**: handlers `throw errors.xxx(...)`; the entry point formats them. Unknown errors are logged and masked.
- **Transactions**: `withTransaction(async (client) => { ... })` — commits on success, rolls back on any throw.

### 3.5 Database configuration and bootstrap

- `DATABASE_URL` (or `POSTGRES_URL`) is required; the API fails fast with a clear message if it is missing.
- On the first request handled by a new serverless instance, `ensureDatabase()` takes a PostgreSQL advisory lock, creates missing tables from `database/schema.sql`, and — only if `users` is empty — loads `database/seed.sql`. Later requests on the same instance skip the check entirely.
- `database/**` is bundled into the function via `vercel.json` → `functions.includeFiles`.

## 4. Workflows

### 4.1 Login

```mermaid
sequenceDiagram
    participant U as User
    participant F as React SPA
    participant B as api/index.js
    participant D as PostgreSQL

    U->>F: Enter email and password
    F->>B: POST /api/auth/login
    B->>D: SELECT user by email
    D-->>B: user row + BCrypt hash
    B->>B: bcrypt.compare (constant-time against a dummy hash if unknown email)
    B->>D: INSERT INTO sessions (sha256(token), user_id, expires_at)
    B-->>F: 200 { user } + Set-Cookie fitsphere_session (HttpOnly, SameSite=Lax, Secure)
    F-->>U: Redirect to /admin or /member
```

### 4.2 Class booking (strict concurrency sequence)

```mermaid
sequenceDiagram
    participant M as Member
    participant F as React SPA
    participant B as routes/bookings.js
    participant D as PostgreSQL

    M->>F: Click "Book seat"
    F->>B: POST /api/bookings { classId }
    B->>D: BEGIN
    B->>D: 1. SELECT … FROM gym_classes WHERE id=$1 FOR UPDATE   (lock first)
    B->>D: 2. SELECT valid subscription (status=ACTIVE AND today BETWEEN dates)
    B->>B: 3. class SCHEDULED and start in the future?
    B->>D: 4. COUNT active bookings for (user, class)  → DUPLICATE_BOOKING if > 0
    B->>D: 5. COUNT active bookings for class         → CLASS_FULL if ≥ capacity
    B->>D: 6. INSERT INTO bookings (status BOOKED)
    B->>D: 7. COMMIT (releases the row lock)
    B-->>F: 201 { booking }
    F-->>M: Toast + refreshed seat count
```

Locking the class row first serialises every concurrent attempt for that class. The integration suite races three members for a single seat (exactly one succeeds) and fires eight simultaneous requests from one member (exactly one succeeds).

### 4.3 Unified member creation (3-in-1)

`POST /users` validates all eight fields, hashes the password, then inside one transaction checks email uniqueness and plan activity, computes `endDate = startDate + durationMonths − 1 day` (end-of-month clamped), and inserts `users`, `subscriptions`, `payments`. Any failure rolls everything back.

## 5. Deletion & Data Integrity Policy (Soft Delete)

- **Members:** `account_status = 'INACTIVE'`; sessions deleted immediately. Never physically deleted.
- **Trainers / Plans:** `is_active = FALSE`; hidden from public endpoints; still referenced by history.
- **Bookings:** `status = 'CANCELLED'`; re-booking inserts a new row.
- **Subscriptions / Payments:** never deleted.
- Foreign keys use `ON DELETE RESTRICT` (sessions: `CASCADE`).

## 6. Authentication and Authorization

- **Session-based:** opaque 32-byte random token in an `HttpOnly` cookie; only its SHA-256 hash is stored. Lifetime 7 days.
- **`GET /auth/me`** serves both roles; **`GET /users/me`** is member-only profile self-service (admins get `403`).
- **Password security:** BCrypt cost 10; policy ≥ 6 characters, no whitespace; change via `PUT /users/me/password`.
- **Authorization** is enforced in `authorize()` before any handler, and again inside handlers for ownership checks (own bookings, own subscription).
- **Deactivation** revokes all sessions of the account at once.

## 7. Deployment Topology

```text
GitHub repo ──push──▶ Vercel project
                      ├─ Build: vite build  → dist/  (static, CDN-cached, immutable assets)
                      ├─ Function: api/index.js (Node 20, 15 s max duration)
                      ├─ Rewrites: /api/* → function, everything else → index.html (SPA)
                      └─ Env: DATABASE_URL (injected by the Postgres integration), GYM_TIMEZONE (optional)
                                  │
                                  ▼
                        Managed PostgreSQL (Neon / Vercel Postgres / Supabase)
```

Local development mirrors this: `npm run dev` runs the same function behind a tiny Node HTTP server on `:8080` and Vite on `:3000` with `/api` proxied.

## 8. Related Documentation

| Document | Purpose |
|---|---|
| `PROJECT_CONTEXT.md` | Central project overview |
| `PROJECT_REQUIREMENTS.md` | Functional and non-functional requirements |
| `DATABASE_SCHEMA.md` | Database design |
| `API_CONTRACT.md` | API endpoints and data formats |
| `DEVELOPMENT_WORKFLOW.md` | Team responsibilities and collaboration |
| `TASKS.md` | Development task breakdown |
