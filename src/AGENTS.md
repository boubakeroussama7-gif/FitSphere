# Frontend Agent Guidelines — FitSphere

These guidelines apply to all AI agents and developers working on the React application (`src/`).

---

## Stack

- React 18 with JavaScript (**no TypeScript**), Vite, React Router 6, vanilla CSS (`src/styles/index.css`), Fetch API.
- No UI frameworks, no CSS-in-JS, no icon libraries (icons are inline SVG in `components/common/Icons.jsx`), no state-management libraries.

---

## Rules

1. **All HTTP goes through `src/services/api.js`** (`api.get/post/put/delete`) via the per-resource service modules. Never call `fetch` directly. The client sends `credentials: "include"` and throws `ApiError { status, code, message }`.
2. **Follow `docs/API_CONTRACT.md`:** do not invent endpoints, query parameters or JSON keys. If something is missing, propose the contract change first.
3. **Authentication state** lives in `context/AuthContext.jsx` (`useAuth()`): `user`, `loading`, `login`, `logout`, `setUser`. Route protection is `routes/ProtectedRoute.jsx` with `allowedRoles`. The frontend never decides authorization on its own; the API re-checks everything.
4. **Data loading:** use `hooks/useAsync.js` for reads (`{ data, loading, error, reload }`) and render `PageLoader`, `ErrorState` and `EmptyState` consistently. Forms use `hooks/useForm.js`.
5. **Feedback:** success and failure of user actions go through `useToast()`; field-level problems render inline (`.form-error`, `Field` `error`). Error messages from the API are safe to display as-is.
6. **Structure:** pages live in `features/<role>/pages/`, role-specific pieces in `features/<role>/components/`, cross-role pieces in `components/common/`, shells in `components/layout/`. Dashboards stay lazy-loaded in `App.jsx`.
7. **Styling:** use the tokens and classes in `styles/index.css`; add new rules at the end of the file. Do not add per-component CSS files or inline style objects except for dynamic values (e.g. a progress width). Respect `prefers-reduced-motion` and keep visible focus states.
8. **Formatting:** dates, times and money are formatted only through `utils/format.js`.
9. **Accessibility & copy:** labels on every control (`Field`), `aria-*` on dialogs and menus, sentence case, plain verbs on buttons ("Book seat", "Save changes"), no exclamation marks.
10. **Performance:** keep the public bundle small — no new dependencies without a stated reason; prefer one request per resource and client-side filtering for the data volumes of a single gym.
11. **Build check:** `npm run build` must succeed with zero errors before a PR.
