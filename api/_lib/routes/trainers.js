// Trainers: public listing + administrative CRUD with soft delete.
import { isUniqueViolation, query } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import { idParam, optionalEmail, optionalPhone, requireBoolean, requireString } from "../validate.js";

const COLUMNS = `id, full_name AS "fullName", specialization, phone, email, is_active AS "isActive"`;

function readTrainerBody(body) {
  return [
    requireString(body, "fullName", { max: 100, label: "Full name" }),
    requireString(body, "specialization", { max: 100, label: "Specialization" }),
    optionalPhone(body),
    optionalEmail(body),
  ];
}

// GET /trainers?all=true
route("GET", "/trainers", "PUBLIC", async ({ res, user, query: q }) => {
  const showAll = q.all === "true" && user?.role === "ADMIN";
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM trainers ${showAll ? "" : "WHERE is_active = TRUE"} ORDER BY full_name`
  );
  sendJson(res, 200, rows);
});

// POST /trainers
route("POST", "/trainers", "ADMIN", async ({ res, body }) => {
  const values = readTrainerBody(body);
  try {
    const { rows } = await query(
      `INSERT INTO trainers (full_name, specialization, phone, email)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      values
    );
    sendJson(res, 201, { message: "Trainer created successfully", trainer: rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) throw errors.emailExists();
    throw err;
  }
});

// GET /trainers/:id
route("GET", "/trainers/:id", "PUBLIC", async ({ res, user, params }) => {
  const id = idParam(params.id, "Trainer");
  const { rows } = await query(`SELECT ${COLUMNS} FROM trainers WHERE id = $1`, [id]);
  const trainer = rows[0];
  if (!trainer || (!trainer.isActive && user?.role !== "ADMIN")) throw errors.notFound("Trainer");
  sendJson(res, 200, trainer);
});

// PUT /trainers/:id
route("PUT", "/trainers/:id", "ADMIN", async ({ res, params, body }) => {
  const id = idParam(params.id, "Trainer");
  const values = readTrainerBody(body);
  try {
    const { rows } = await query(
      `UPDATE trainers SET full_name = $1, specialization = $2, phone = $3, email = $4
        WHERE id = $5 RETURNING ${COLUMNS}`,
      [...values, id]
    );
    if (!rows[0]) throw errors.notFound("Trainer");
    sendJson(res, 200, { message: "Trainer updated successfully", trainer: rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) throw errors.emailExists();
    throw err;
  }
});

async function setActive(id, isActive) {
  const { rows } = await query(
    `UPDATE trainers SET is_active = $1 WHERE id = $2 RETURNING id, is_active AS "isActive"`,
    [isActive, id]
  );
  if (!rows[0]) throw errors.notFound("Trainer");
  return rows[0];
}

// PUT /trainers/:id/status
route("PUT", "/trainers/:id/status", "ADMIN", async ({ res, params, body }) => {
  const id = idParam(params.id, "Trainer");
  const isActive = requireBoolean(body, "isActive", { label: "isActive" });
  const row = await setActive(id, isActive);
  sendJson(res, 200, {
    message: `Trainer ${isActive ? "activated" : "deactivated"} successfully`,
    ...row,
  });
});

// DELETE /trainers/:id — soft delete
route("DELETE", "/trainers/:id", "ADMIN", async ({ res, params }) => {
  const id = idParam(params.id, "Trainer");
  const row = await setActive(id, false);
  sendJson(res, 200, { message: "Trainer deactivated successfully (Soft Delete)", ...row });
});
