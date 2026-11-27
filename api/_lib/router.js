// Minimal route table + matcher. Each route declares the access level the
// server enforces BEFORE the handler runs:
//   "PUBLIC"  anyone
//   "AUTH"    any logged-in user (MEMBER or ADMIN)
//   "MEMBER"  members only
//   "ADMIN"   administrators only
import { errors } from "./http.js";

const routes = [];

export function route(method, pattern, access, handler) {
  const segments = pattern.split("/").filter(Boolean);
  routes.push({ method, segments, access, handler, pattern });
}

/** Find the route for a method + path. Returns { route, params } or null. */
export function match(method, path) {
  const parts = path.split("/").filter(Boolean);
  let pathMatched = false;
  for (const r of routes) {
    if (r.segments.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      const seg = r.segments[i];
      if (seg.startsWith(":")) {
        params[seg.slice(1)] = decodeURIComponent(parts[i]);
      } else if (seg !== parts[i]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    pathMatched = true;
    if (r.method === method) return { route: r, params };
  }
  return pathMatched ? { methodNotAllowed: true } : null;
}

/** Throw the right 401/403 when `user` may not use a route. */
export function authorize(access, user) {
  if (access === "PUBLIC") return;
  if (!user) throw errors.authRequired();
  if (access === "AUTH") return;
  if (access === "MEMBER" && user.role !== "MEMBER") {
    throw errors.accessDenied("This resource is available to members only.");
  }
  if (access === "ADMIN" && user.role !== "ADMIN") {
    throw errors.accessDenied("Administrator access required.");
  }
}

export function listRoutes() {
  return routes.map((r) => `${r.method} /${r.segments.join("/")} [${r.access}]`);
}
