// Subscriptions: member history, administrative listing, atomic renewal
// (subscription + payment) and cancellation. Validity is never stored — it is
// computed on every read from status + today's date.
import { query, withTransaction } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import { addMonthsInclusive } from "../time.js";
import { idParam, requireAmount, requireDate, requireInt } from "../validate.js";

// $1 is always today's date (gym time zone).
const COLUMNS = `
  s.id, s.user_id AS "userId", u.full_name AS "userName",
  s.plan_id AS "planId", p.name AS "planName", p.price AS "planPrice",
  s.start_date AS "startDate", s.end_date AS "endDate", s.status,
  (s.status = 'ACTIVE' AND $1::date BETWEEN s.start_date AND s.end_date) AS "isCurrentlyValid",
  s.created_at AS "createdAt"`;

const FROM = `FROM subscriptions s
  JOIN users u ON u.id = s.user_id
  JOIN membership_plans p ON p.id = s.plan_id`;

// GET /subscriptions/my
route("GET", "/subscriptions/my", "MEMBER", async ({ res, user, now }) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} ${FROM} WHERE s.user_id = $2 ORDER BY s.start_date DESC, s.id DESC`,
    [now.date, user.id]
  );
  sendJson(res, 200, rows);
});

// GET /subscriptions?userId=15&status=ACTIVE
route("GET", "/subscriptions", "ADMIN", async ({ res, query: q, now }) => {
  const params = [now.date];
  const conditions = [];
  if (q.userId) {
    params.push(idParam(q.userId, "User"));
    conditions.push(`s.user_id = $${params.length}`);
  }
  if (q.status) {
    const status = q.status.toUpperCase();
    if (!["ACTIVE", "EXPIRED", "CANCELLED"].includes(status)) {
      throw errors.validation("status must be ACTIVE, EXPIRED or CANCELLED.");
    }
    params.push(status);
    conditions.push(`s.status = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT ${COLUMNS} ${FROM} ${where} ORDER BY s.created_at DESC, s.id DESC`,
    params
  );
  sendJson(res, 200, rows);
});

// POST /subscriptions — renewal for an existing member (atomic with payment)
route("POST", "/subscriptions", "ADMIN", async ({ res, body }) => {
  const userId = requireInt(body, "userId", { label: "Member" });
  const planId = requireInt(body, "planId", { label: "Plan" });
  const startDate = requireDate(body, "startDate", { label: "Start date" });
  const amount = requireAmount(body, "amount", { label: "Amount" });
  const paymentDate = requireDate(body, "paymentDate", { label: "Payment date" });

  const result = await withTransaction(async (client) => {
    const member = await client.query(
      `SELECT role, account_status AS "accountStatus" FROM users WHERE id = $1`,
      [userId]
    );
    if (!member.rows[0]) throw errors.notFound("Member");
    if (member.rows[0].role !== "MEMBER") throw errors.validation("Only members can hold subscriptions.");
    if (member.rows[0].accountStatus !== "ACTIVE") {
      throw errors.validation("This member account is inactive. Reactivate it before renewing.");
    }

    const plan = await client.query(
      `SELECT duration_months AS "durationMonths", is_active AS "isActive"
         FROM membership_plans WHERE id = $1`,
      [planId]
    );
    if (!plan.rows[0]) throw errors.validation("The selected plan does not exist.");
    if (!plan.rows[0].isActive) throw errors.validation("The selected plan is not active.");

    const endDate = addMonthsInclusive(startDate, plan.rows[0].durationMonths);

    const sub = await client.query(
      `INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, 'ACTIVE')
       RETURNING id, user_id AS "userId", plan_id AS "planId",
                 start_date AS "startDate", end_date AS "endDate", status`,
      [userId, planId, startDate, endDate]
    );
    const pay = await client.query(
      `INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
       VALUES ($1, $2, $3, $4, 'PAID')
       RETURNING id, amount, payment_date AS "paymentDate", payment_status AS "paymentStatus"`,
      [userId, sub.rows[0].id, amount, paymentDate]
    );
    return { subscription: sub.rows[0], payment: pay.rows[0] };
  });

  sendJson(res, 201, { message: "Subscription renewed successfully", ...result });
});

// GET /subscriptions/:id — admin, or the owning member
route("GET", "/subscriptions/:id", "AUTH", async ({ res, user, params, now }) => {
  const id = idParam(params.id, "Subscription");
  const { rows } = await query(`SELECT ${COLUMNS} ${FROM} WHERE s.id = $2`, [now.date, id]);
  const sub = rows[0];
  if (!sub) throw errors.notFound("Subscription");
  if (user.role !== "ADMIN" && sub.userId !== user.id) throw errors.accessDenied();
  sendJson(res, 200, sub);
});

// PUT /subscriptions/:id/cancel
route("PUT", "/subscriptions/:id/cancel", "ADMIN", async ({ res, params }) => {
  const id = idParam(params.id, "Subscription");
  const current = await query("SELECT status FROM subscriptions WHERE id = $1", [id]);
  if (!current.rows[0]) throw errors.notFound("Subscription");
  if (current.rows[0].status === "CANCELLED") {
    throw errors.validation("This subscription is already cancelled.");
  }
  const { rows } = await query(
    `UPDATE subscriptions SET status = 'CANCELLED' WHERE id = $1 RETURNING id, status`,
    [id]
  );
  sendJson(res, 200, { message: "Subscription cancelled successfully", ...rows[0] });
});
