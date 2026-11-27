// FitSphere API — single serverless entry point.
//
// Vercel rewrites every /api/* request to this function (see vercel.json), so
// the whole API shares one cold start and one database pool. The handler is a
// plain Node (req, res) function and runs unchanged under scripts/dev-server.js
// for local development.
import { ensureDatabase } from "./_lib/migrate.js";
import { getSessionUser } from "./_lib/session.js";
import { errors, readJsonBody, sendError, sendJson } from "./_lib/http.js";
import { authorize, match } from "./_lib/router.js";
import { gymNow } from "./_lib/time.js";

// Registering the route modules populates the route table.
import "./_lib/routes/auth.js";
import "./_lib/routes/users.js";
import "./_lib/routes/trainers.js";
import "./_lib/routes/plans.js";
import "./_lib/routes/subscriptions.js";
import "./_lib/routes/payments.js";
import "./_lib/routes/classes.js";
import "./_lib/routes/bookings.js";

const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH"]);

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    let path = url.pathname.replace(/^\/api(?=\/|$)/, "") || "/";
    if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
    const method = req.method.toUpperCase();

    if (method === "OPTIONS") {
      // Same-origin deployment: no CORS needed. Answer preflights politely anyway.
      res.statusCode = 204;
      res.setHeader("Allow", "GET, POST, PUT, DELETE, OPTIONS");
      res.end();
      return;
    }

    if (path === "/health") {
      sendJson(res, 200, { status: "ok", time: new Date().toISOString() });
      return;
    }

    const found = match(method, path);
    if (!found) throw errors.notFound("Endpoint");
    if (found.methodNotAllowed) {
      sendJson(res, 405, {
        error: "METHOD_NOT_ALLOWED",
        message: `${method} is not supported on ${path}.`,
      });
      return;
    }

    await ensureDatabase();

    const user = await getSessionUser(req);
    authorize(found.route.access, user);

    const body = METHODS_WITH_BODY.has(method) ? await readJsonBody(req) : {};
    const ctx = {
      req,
      res,
      user,
      params: found.params,
      query: Object.fromEntries(url.searchParams.entries()),
      body,
      now: gymNow(),
    };
    await found.route.handler(ctx);
  } catch (err) {
    sendError(res, err);
  }
}
