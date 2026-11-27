// Gym classes: public/member schedule and administrative management.
// `isBookable` and `activeBookingsCount` are computed on every read.
import { query } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import {
  idParam,
  optionalString,
  requireDate,
  requireInt,
  requireString,
  requireTime,
} from "../validate.js";

// $1 = today's date, $2 = current time (gym time zone)
const COLUMNS = `
  c.id, c.name, c.description, c.trainer_id AS "trainerId", t.full_name AS "trainerName",
  t.specialization AS "trainerSpecialization",
  c.class_date AS "classDate", c.start_time AS "startTime", c.end_time AS "endTime",
  c.capacity,
  (SELECT COUNT(*)::int FROM bookings b WHERE b.class_id = c.id AND b.status = 'BOOKED')
    AS "activeBookingsCount",
  c.status,
  (c.status = 'SCHEDULED'
     AND (c.class_date > $1::date OR (c.class_date = $1::date AND c.start_time > $2::time)))
    AS "isBookable",
  c.created_at AS "createdAt"`;

const FROM = `FROM gym_classes c JOIN trainers t ON t.id = c.trainer_id`;

const STATUSES = ["SCHEDULED", "CANCELLED", "COMPLETED"];

// GET /classes?status=SCHEDULED|CANCELLED|COMPLETED|ALL&includePast=true&trainerId=1
route("GET", "/classes", "PUBLIC", async ({ res, user, query: q, now }) => {
  const isAdmin = user?.role === "ADMIN";
  const params = [now.date, now.time];
  const conditions = [];

  const status = (q.status || "SCHEDULED").toUpperCase();
  if (status === "ALL") {
    if (!isAdmin) throw errors.accessDenied("Only administrators can list all class statuses.");
  } else {
    if (!STATUSES.includes(status)) throw errors.validation("status must be SCHEDULED, CANCELLED, COMPLETED or ALL.");
    if (!isAdmin && status !== "SCHEDULED") {
      throw errors.accessDenied("Only administrators can filter by this status.");
    }
    params.push(status);
    conditions.push(`c.status = $${params.length}`);
  }

  const includePast = q.includePast === "true" && isAdmin;
  if (!includePast) {
    // Hide classes whose session has already finished.
    conditions.push(`(c.class_date > $1::date OR (c.class_date = $1::date AND c.end_time > $2::time))`);
  }

  if (q.trainerId) {
    params.push(idParam(q.trainerId, "Trainer"));
    conditions.push(`c.trainer_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const order = includePast
    ? "ORDER BY c.class_date DESC, c.start_time DESC"
    : "ORDER BY c.class_date, c.start_time";
  const { rows } = await query(`SELECT ${COLUMNS} ${FROM} ${where} ${order}`, params);
  sendJson(res, 200, rows);
});

async function loadClass(id, now) {
  const { rows } = await query(`SELECT ${COLUMNS} ${FROM} WHERE c.id = $3`, [now.date, now.time, id]);
  if (!rows[0]) throw errors.notFound("Class");
  return rows[0];
}

// GET /classes/:id
route("GET", "/classes/:id", "PUBLIC", async ({ res, params, now }) => {
  sendJson(res, 200, await loadClass(idParam(params.id, "Class"), now));
});

async function readClassBody(body, now, currentTrainerId = null) {
  const name = requireString(body, "name", { max: 100, label: "Class name" });
  const description = optionalString(body, "description", { max: 2000, label: "Description" });
  const trainerId = requireInt(body, "trainerId", { label: "Trainer" });
  const classDate = requireDate(body, "classDate", { label: "Class date" });
  const startTime = requireTime(body, "startTime", { label: "Start time" });
  const endTime = requireTime(body, "endTime", { label: "End time" });
  const capacity = requireInt(body, "capacity", { min: 1, label: "Capacity" });

  if (endTime <= startTime) throw errors.validation("End time must be later than start time.");
  if (classDate < now.date) throw errors.validation("Class date cannot be in the past.");

  const trainer = await query(`SELECT is_active AS "isActive" FROM trainers WHERE id = $1`, [trainerId]);
  if (!trainer.rows[0]) throw errors.validation("The selected trainer does not exist.");
  if (!trainer.rows[0].isActive && trainerId !== currentTrainerId) {
    throw errors.validation("Inactive trainers cannot be assigned to classes.");
  }
  return [name, description, trainerId, classDate, startTime, endTime, capacity];
}

// POST /classes
route("POST", "/classes", "ADMIN", async ({ res, body, now }) => {
  const values = await readClassBody(body, now);
  const { rows } = await query(
    `INSERT INTO gym_classes (name, description, trainer_id, class_date, start_time, end_time, capacity)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    values
  );
  sendJson(res, 201, { message: "Class created successfully", class: await loadClass(rows[0].id, now) });
});

// PUT /classes/:id
route("PUT", "/classes/:id", "ADMIN", async ({ res, params, body, now }) => {
  const id = idParam(params.id, "Class");
  const current = await loadClass(id, now);
  const values = await readClassBody(body, now, current.trainerId);
  if (values[6] < current.activeBookingsCount) {
    throw errors.validation(
      `Capacity cannot be lower than the ${current.activeBookingsCount} active bookings.`
    );
  }
  await query(
    `UPDATE gym_classes SET name = $1, description = $2, trainer_id = $3, class_date = $4,
            start_time = $5, end_time = $6, capacity = $7
      WHERE id = $8`,
    [...values, id]
  );
  sendJson(res, 200, { message: "Class updated successfully", class: await loadClass(id, now) });
});

async function setClassStatus(id, status, now) {
  const current = await loadClass(id, now);
  if (current.status === status) throw errors.validation(`Class is already ${status.toLowerCase()}.`);
  if (current.status === "COMPLETED") throw errors.validation("A completed class cannot be changed.");
  await query("UPDATE gym_classes SET status = $1 WHERE id = $2", [status, id]);
  return loadClass(id, now);
}

// PUT /classes/:id/cancel
route("PUT", "/classes/:id/cancel", "ADMIN", async ({ res, params, now }) => {
  const cls = await setClassStatus(idParam(params.id, "Class"), "CANCELLED", now);
  sendJson(res, 200, { message: "Class cancelled successfully", class: cls });
});

// PUT /classes/:id/complete
route("PUT", "/classes/:id/complete", "ADMIN", async ({ res, params, now }) => {
  const cls = await setClassStatus(idParam(params.id, "Class"), "COMPLETED", now);
  sendJson(res, 200, { message: "Class marked as completed", class: cls });
});
