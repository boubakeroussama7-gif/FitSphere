// Payments: read-only administrative audit log. Payment rows are only ever
// created inside POST /users (member creation) and POST /subscriptions
// (renewal) — there is deliberately no POST /payments.
import { query } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import { idParam } from "../validate.js";

const COLUMNS = `
  pm.id, pm.user_id AS "userId", u.full_name AS "userName",
  pm.subscription_id AS "subscriptionId", pl.name AS "planName",
  pm.amount, pm.payment_date AS "paymentDate", pm.payment_status AS "paymentStatus",
  pm.created_at AS "createdAt"`;

const FROM = `FROM payments pm
  JOIN users u ON u.id = pm.user_id
  JOIN subscriptions s ON s.id = pm.subscription_id
  JOIN membership_plans pl ON pl.id = s.plan_id`;

// GET /payments?userId=15
route("GET", "/payments", "ADMIN", async ({ res, query: q }) => {
  const params = [];
  let where = "";
  if (q.userId) {
    params.push(idParam(q.userId, "User"));
    where = "WHERE pm.user_id = $1";
  }
  const { rows } = await query(
    `SELECT ${COLUMNS} ${FROM} ${where} ORDER BY pm.payment_date DESC, pm.id DESC`,
    params
  );
  sendJson(res, 200, rows);
});

// GET /payments/subscription/:subscriptionId
route("GET", "/payments/subscription/:subscriptionId", "ADMIN", async ({ res, params }) => {
  const subscriptionId = idParam(params.subscriptionId, "Subscription");
  const { rows } = await query(`SELECT ${COLUMNS} ${FROM} WHERE pm.subscription_id = $1`, [
    subscriptionId,
  ]);
  if (!rows[0]) throw errors.notFound("Payment");
  sendJson(res, 200, rows[0]);
});

// GET /payments/:id
route("GET", "/payments/:id", "ADMIN", async ({ res, params }) => {
  const id = idParam(params.id, "Payment");
  const { rows } = await query(`SELECT ${COLUMNS} ${FROM} WHERE pm.id = $1`, [id]);
  if (!rows[0]) throw errors.notFound("Payment");
  sendJson(res, 200, rows[0]);
});
