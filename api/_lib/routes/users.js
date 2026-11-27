// Users: member self-service profile + administrative member management,
// including the unified 3-in-1 member creation (user + subscription + payment).
import bcrypt from "bcryptjs";
import { isUniqueViolation, query, withTransaction } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import { addMonthsInclusive } from "../time.js";
import {
  idParam,
  optionalPhone,
  requireAmount,
  requireDate,
  requireEmail,
  requireEnum,
  requireInt,
  requirePassword,
  requireString,
} from "../validate.js";

const BCRYPT_ROUNDS = 10;

const USER_COLUMNS = `id, full_name AS "fullName", email, phone, role,
  account_status AS "accountStatus"`;
const USER_COLUMNS_FULL = `${USER_COLUMNS}, created_at AS "createdAt"`;

async function findUser(id, columns = USER_COLUMNS_FULL) {
  const { rows } = await query(`SELECT ${columns} FROM users WHERE id = $1`, [id]);
  if (!rows[0]) throw errors.notFound("User");
  return rows[0];
}

// ---------------------------------------------------------------------------
// Member self-service
// ---------------------------------------------------------------------------

// GET /users/me
route("GET", "/users/me", "MEMBER", async ({ res, user }) => {
  sendJson(res, 200, await findUser(user.id, USER_COLUMNS));
});

// PUT /users/me  — only fullName and phone; anything else is ignored
route("PUT", "/users/me", "MEMBER", async ({ res, user, body }) => {
  const fullName = requireString(body, "fullName", { max: 100, label: "Full name" });
  const phone = optionalPhone(body);
  const { rows } = await query(
    `UPDATE users SET full_name = $1, phone = $2 WHERE id = $3 RETURNING ${USER_COLUMNS}`,
    [fullName, phone, user.id]
  );
  sendJson(res, 200, { message: "Profile updated successfully", user: rows[0] });
});

// PUT /users/me/password — any signed-in user (members and administrators)
route("PUT", "/users/me/password", "AUTH", async ({ res, user, body }) => {
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  if (!currentPassword) throw errors.validation("Current password is required.");
  const newPassword = requirePassword(body, "newPassword", { label: "New password" });

  const { rows } = await query("SELECT password FROM users WHERE id = $1", [user.id]);
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password))) {
    throw errors.invalidCurrentPassword();
  }
  if (currentPassword === newPassword) {
    throw errors.validation("New password must be different from the current password.");
  }
  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await query("UPDATE users SET password = $1 WHERE id = $2", [hash, user.id]);
  sendJson(res, 200, { message: "Password changed successfully" });
});

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

// GET /users?role=MEMBER|ADMIN|ALL&status=ACTIVE|INACTIVE
route("GET", "/users", "ADMIN", async ({ res, query: q }) => {
  const conditions = [];
  const params = [];
  const role = (q.role || "MEMBER").toUpperCase();
  if (role !== "ALL") {
    if (!["MEMBER", "ADMIN"].includes(role)) throw errors.validation("role must be MEMBER, ADMIN or ALL.");
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }
  if (q.status) {
    const status = q.status.toUpperCase();
    if (!["ACTIVE", "INACTIVE"].includes(status)) throw errors.validation("status must be ACTIVE or INACTIVE.");
    params.push(status);
    conditions.push(`account_status = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT ${USER_COLUMNS_FULL} FROM users ${where} ORDER BY created_at DESC, id DESC`,
    params
  );
  sendJson(res, 200, rows);
});

// POST /users — unified member creation (all 8 fields required)
route("POST", "/users", "ADMIN", async ({ res, body }) => {
  const fullName = requireString(body, "fullName", { max: 100, label: "Full name" });
  const email = requireEmail(body);
  const phone = requireString(body, "phone", { max: 20, label: "Phone" });
  if (!/^[0-9+() .-]{4,20}$/.test(phone)) {
    throw errors.validation("Phone must contain only digits, spaces, +, -, ( ).");
  }
  const password = requirePassword(body, "password");
  const planId = requireInt(body, "planId", { label: "Plan" });
  const startDate = requireDate(body, "startDate", { label: "Start date" });
  const amount = requireAmount(body, "amount", { label: "Amount" });
  const paymentDate = requireDate(body, "paymentDate", { label: "Payment date" });

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const result = await withTransaction(async (client) => {
      const existing = await client.query("SELECT 1 FROM users WHERE email = $1", [email]);
      if (existing.rowCount > 0) throw errors.emailExists();

      const plan = await client.query(
        `SELECT id, duration_months AS "durationMonths", is_active AS "isActive"
           FROM membership_plans WHERE id = $1`,
        [planId]
      );
      if (!plan.rows[0]) throw errors.validation("The selected plan does not exist.");
      if (!plan.rows[0].isActive) throw errors.validation("The selected plan is not active.");

      const endDate = addMonthsInclusive(startDate, plan.rows[0].durationMonths);

      const user = await client.query(
        `INSERT INTO users (full_name, email, password, phone, role, account_status)
         VALUES ($1, $2, $3, $4, 'MEMBER', 'ACTIVE')
         RETURNING ${USER_COLUMNS}`,
        [fullName, email, hash, phone]
      );
      const userId = user.rows[0].id;

      const sub = await client.query(
        `INSERT INTO subscriptions (user_id, plan_id, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, 'ACTIVE')
         RETURNING id, plan_id AS "planId", start_date AS "startDate",
                   end_date AS "endDate", status`,
        [userId, planId, startDate, endDate]
      );

      const pay = await client.query(
        `INSERT INTO payments (user_id, subscription_id, amount, payment_date, payment_status)
         VALUES ($1, $2, $3, $4, 'PAID')
         RETURNING id, amount, payment_date AS "paymentDate", payment_status AS "paymentStatus"`,
        [userId, sub.rows[0].id, amount, paymentDate]
      );

      return { user: user.rows[0], subscription: sub.rows[0], payment: pay.rows[0] };
    });

    sendJson(res, 201, {
      message: "Member created successfully with initial subscription and payment",
      ...result,
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw errors.emailExists();
    throw err;
  }
});

// GET /users/:id
route("GET", "/users/:id", "ADMIN", async ({ res, params }) => {
  sendJson(res, 200, await findUser(idParam(params.id, "User")));
});

// PUT /users/:id — fullName, email, phone (role optional)
route("PUT", "/users/:id", "ADMIN", async ({ res, params, user: admin, body }) => {
  const id = idParam(params.id, "User");
  const current = await findUser(id);
  const fullName = requireString(body, "fullName", { max: 100, label: "Full name" });
  const email = requireEmail(body);
  const phone = optionalPhone(body);
  const role = body.role === undefined ? current.role : requireEnum(body, "role", ["ADMIN", "MEMBER"]);
  if (id === admin.id && role !== "ADMIN") {
    throw errors.validation("You cannot remove your own administrator role.");
  }
  try {
    const { rows } = await query(
      `UPDATE users SET full_name = $1, email = $2, phone = $3, role = $4
        WHERE id = $5 RETURNING ${USER_COLUMNS}`,
      [fullName, email, phone, role, id]
    );
    sendJson(res, 200, { message: "User updated successfully", user: rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) throw errors.emailExists();
    throw err;
  }
});

async function setStatus(id, status) {
  const { rows } = await query(
    `UPDATE users SET account_status = $1 WHERE id = $2 RETURNING id, account_status AS "accountStatus"`,
    [status, id]
  );
  if (!rows[0]) throw errors.notFound("User");
  if (status === "INACTIVE") {
    // A deactivated account is logged out everywhere immediately.
    await query("DELETE FROM sessions WHERE user_id = $1", [id]);
  }
  return rows[0];
}

// PUT /users/:id/status
route("PUT", "/users/:id/status", "ADMIN", async ({ res, params, user: admin, body }) => {
  const id = idParam(params.id, "User");
  const status = requireEnum(body, "accountStatus", ["ACTIVE", "INACTIVE"], { label: "Account status" });
  if (id === admin.id && status === "INACTIVE") {
    throw errors.validation("You cannot deactivate your own account.");
  }
  const row = await setStatus(id, status);
  sendJson(res, 200, { message: `User status updated to ${status}`, ...row });
});

// DELETE /users/:id — soft delete
route("DELETE", "/users/:id", "ADMIN", async ({ res, params, user: admin }) => {
  const id = idParam(params.id, "User");
  if (id === admin.id) throw errors.validation("You cannot deactivate your own account.");
  const row = await setStatus(id, "INACTIVE");
  sendJson(res, 200, { message: "Member account deactivated successfully (Soft Delete)", ...row });
});
