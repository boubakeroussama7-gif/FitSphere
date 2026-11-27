# Root Agent Guidelines — FitSphere

These guidelines apply to all AI agents and developers working across the FitSphere repository.

---

## AI Agent Context Awareness

1. **Central Context Reference:** Always read `PROJECT_CONTEXT.md` before analyzing or implementing project-wide changes.
2. **Feature-Specific Documentation:** Read the relevant documentation in `docs/` before modifying a specific feature (`API_CONTRACT.md` for endpoints, `DATABASE_SCHEMA.md` for tables, `ARCHITECTURE.md` for structure).
3. **Approved Source of Truth:** Treat approved documentation as the absolute source of truth.
4. **Identify Gaps Proactively:** If documentation is missing, contradictory, or incomplete, report the issue instead of inventing requirements.
5. **Keep Documentation Synchronized:** After implementing an approved change, update the relevant documentation.
6. **Verify Current Status:** Check `docs/TASKS.md` and the code before assuming a feature is implemented or pending.

---

## General Principles

1. **Read Before Acting:** Read `README.md`, `PROJECT_CONTEXT.md`, and the relevant `docs/` files before implementing any feature or modifying existing code.
2. **Respect Established Architecture:** A React SPA (`src/`) and a single Node serverless function (`api/`) deployed together on Vercel, backed by PostgreSQL. Do not alter architectural boundaries without explicit approval.
3. **Approved Technology Stack Only:**
   - **Frontend:** React 18 (JavaScript, not TypeScript), Vite, React Router, vanilla CSS, Fetch API.
   - **API:** Node.js 20+ ES modules, `pg`, `bcryptjs`. No Express, no ORM.
   - **Database:** PostgreSQL 14+.
   - **Strictly Prohibited:** Spring Boot, JSP, Java application servers, MySQL, MongoDB, TypeScript, JWT, UI frameworks, ORMs, or unnecessary third-party libraries.
4. **No Invented Endpoints or Tables:** Never introduce database tables, columns, or API endpoints that are not documented in `docs/DATABASE_SCHEMA.md` or `docs/API_CONTRACT.md`. Propose the documentation change first.
5. **Inspect Existing Files:** Always check existing code and file structures before creating or modifying files.
6. **Avoid Unnecessary Dependencies & Abstractions:** Keep solutions simple, clean, and maintainable. Adding a dependency requires a stated reason.
7. **Never Overwrite Existing Work:** Preserve work created by teammates or other sessions unless explicitly instructed to refactor.
8. **Strict Frontend/API Separation:** The React frontend handles presentation and interaction; the API enforces all business logic, validation, authorization and persistence. Never trust frontend validation alone.
9. **Security & Credentials:** Never hardcode database credentials or secrets. Never commit a real `.env`. Configuration comes from environment variables only.
10. **Serverless Constraints:** No in-memory state between requests, no background workers, no long-running processes. Anything that must persist goes in PostgreSQL.
11. **Explain Changes:** At the end of every task, provide a clear explanation of changes made and list all created or modified files.
12. **Strict Scope Control:** Do not implement features or business logic outside the approved scope of the current task.
13. **Verify:** Run `npm run build` and, for API changes, `npm run test:api` against a freshly seeded local database before considering a task done.

---

## Team Collaboration & Role Ownership

The team follows a **Role-Based Full-Stack Ownership** model across three roles:
- **Member 1:** Visitor / Public Experience (frontend & public API routes)
- **Member 2:** Administrator (frontend & admin API routes)
- **Member 3:** Member (frontend & member API routes) + exclusive database owner

### Rules for Shared Files & Features
- Core infrastructure (`database/`, `api/index.js`, `api/_lib/*`, `src/services/api.js`, `src/context/`, `src/routes/`, `src/components/common/`, `src/styles/index.css`, `vercel.json`, `package.json`) is shared.
- Any change to shared functionality, database tables, or API contracts must be coordinated and agreed upon before implementation.
- Avoid duplicate implementations of shared components, utilities, or queries.

See `api/AGENTS.md` and `src/AGENTS.md` for layer-specific rules.
