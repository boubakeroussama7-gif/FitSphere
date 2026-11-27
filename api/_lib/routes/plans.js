// Membership plans: public catalog + administrative CRUD with soft delete.
import { isUniqueViolation, query } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import {
  idParam,
  optionalString,
  requireAmount,
  requireBoolean,
  requireInt,
  requireString,
} from "../validate.js";

const COLUMNS = `id, name, duration_months AS "durationMonths", price, description,
  is_active AS "isActive"`;

function readPlanBody(body) {
  return [
    requireString(body, "name", { max: 100, label: "Plan name" }),
    requireInt(body, "durationMonths", { min: 1, label: "Duration (months)" }),
    requireAmount(body, "price", { label: "Price" }),
    optionalString(body, "description", { max: 2000, label: "Description" }),
  ];
}

function duplicateName() {
  return errors.duplicate("A plan with this name already exists.");
}

// GET /plans?all=true
route("GET", "/plans", "PUBLIC", async ({ res, user, query: q }) => {
  const showAll = q.all === "true" && user?.role === "ADMIN";
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM membership_plans ${showAll ? "" : "WHERE is_active = TRUE"}
      ORDER BY duration_months, price`
  );
  sendJson(res, 200, rows);
});

// POST /plans
route("POST", "/plans", "ADMIN", async ({ res, body }) => {
  const values = readPlanBody(body);
  try {
    const { rows } = await query(
      `INSERT INTO membership_plans (name, duration_months, price, description)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      values
    );
    sendJson(res, 201, { message: "Plan created successfully", plan: rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
});

// GET /plans/:id
route("GET", "/plans/:id", "PUBLIC", async ({ res, user, params }) => {
  const id = idParam(params.id, "Plan");
  const { rows } = await query(`SELECT ${COLUMNS} FROM membership_plans WHERE id = $1`, [id]);
  const plan = rows[0];
  if (!plan || (!plan.isActive && user?.role !== "ADMIN")) throw errors.notFound("Plan");
  sendJson(res, 200, plan);
});

// PUT /plans/:id
route("PUT", "/plans/:id", "ADMIN", async ({ res, params, body }) => {
  const id = idParam(params.id, "Plan");
  const values = readPlanBody(body);
  try {
    const { rows } = await query(
      `UPDATE membership_plans SET name = $1, duration_months = $2, price = $3, description = $4
        WHERE id = $5 RETURNING ${COLUMNS}`,
      [...values, id]
    );
    if (!rows[0]) throw errors.notFound("Plan");
    sendJson(res, 200, { message: "Plan updated successfully", plan: rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateName();
    throw err;
  }
});

async function setActive(id, isActive) {
  const { rows } = await query(
    `UPDATE membership_plans SET is_active = $1 WHERE id = $2 RETURNING id, is_active AS "isActive"`,
    [isActive, id]
  );
  if (!rows[0]) throw errors.notFound("Plan");
  return rows[0];
}

// PUT /plans/:id/status
route("PUT", "/plans/:id/status", "ADMIN", async ({ res, params, body }) => {
  const id = idParam(params.id, "Plan");
  const isActive = requireBoolean(body, "isActive", { label: "isActive" });
  const row = await setActive(id, isActive);
  sendJson(res, 200, { message: `Plan ${isActive ? "activated" : "deactivated"} successfully`, ...row });
});

// DELETE /plans/:id — soft delete
route("DELETE", "/plans/:id", "ADMIN", async ({ res, params }) => {
  const id = idParam(params.id, "Plan");
  const row = await setActive(id, false);
  sendJson(res, 200, { message: "Plan deactivated successfully (Soft Delete)", ...row });
});
