# API Agent Guidelines — FitSphere

These guidelines apply to all AI agents and developers working on the serverless API (`api/`).

---

## Platform

- **Runtime:** Node.js 20+, ES modules, deployed as **one** Vercel Serverless Function (`api/index.js`). `vercel.json` rewrites every `/api/*` request to it. Files under `api/_lib/` are never exposed as functions.
- **Persistence:** PostgreSQL through `pg` (`api/_lib/db.js`): `query(text, params)` and `withTransaction(fn)`.
- **Security:** `bcryptjs` for password hashing; server-side sessions in the `sessions` table (`api/_lib/session.js`).
- **Local run:** `npm run dev:api` (plain Node HTTP wrapper around the same handler, port 8080).

---

## Architectural Rules

1. **One route = one `route(...)` call** in the matching module under `api/_lib/routes/`:
   ```js
   route("PUT", "/plans/:id/status", "ADMIN", async ({ res, params, body, user, query, now }) => { ... });
   ```
   The third argument is the access level (`PUBLIC`, `AUTH`, `MEMBER`, `ADMIN`) and is enforced by `api/index.js` **before** the handler runs. New route modules must be imported in `api/index.js`.

2. **Database access:**
   - Parameterised SQL only (`$1`, `$2` …). Never interpolate values into SQL strings.
   - Alias columns to camelCase in the SELECT list (`full_name AS "fullName"`) so rows can be returned directly.
   - Multi-step writes go through `withTransaction()`; a thrown error rolls back automatically.
   - Business invariants that depend on concurrency (booking capacity, duplicate active booking) must lock the relevant row first with `SELECT … FOR UPDATE` inside the transaction.
   - Date/time rules use `ctx.now` (`{ date, time }` in the gym's time zone from `api/_lib/time.js`), passed to SQL as parameters — never `CURRENT_DATE` from the database for business logic.

3. **HTTP & API conventions:**
   - Follow `docs/API_CONTRACT.md` exactly: methods, paths, camelCase keys, status codes.
   - Success responses return the entity/message payload directly (no `{ success, data }` wrapper).
   - Errors are thrown as `ApiError` via `errors.*` in `api/_lib/http.js`; the entry point renders `{ "error": "CODE", "message": "..." }`. Add a new code to `http.js` **and** to the contract's error table.
   - Validate every input with `api/_lib/validate.js` helpers; messages must name the field.
   - Responses are JSON with `Content-Type: application/json; charset=UTF-8` and `Cache-Control: no-store` (done by `sendJson`).

4. **Security & authorization:**
   - Never trust a role or user id sent by the client; use `ctx.user` from the session.
   - Ownership checks (own booking, own subscription) happen inside the handler in addition to the route access level.
   - Never return or log password hashes. Never log request bodies containing passwords.

5. **Serverless hygiene:**
   - No module-level mutable state except memoised infrastructure (the pool, the migration promise).
   - Keep the pool small (`max: 3`) and release clients in `finally`.
   - Schema changes go in `database/schema.sql` and must be idempotent, because `api/_lib/migrate.js` applies the file automatically.

6. **Testing:** every endpoint change must be covered in `scripts/test/run.js`; run it against a freshly seeded database (`npm run db:migrate` on an empty DB, `npm run dev:api`, then `npm run test:api`).
