// Bookings: the transactional booking engine, member history, cancellation
// and administrative oversight.
import { query, withTransaction } from "../db.js";
import { errors, sendJson } from "../http.js";
import { route } from "../router.js";
import { idParam, requireInt } from "../validate.js";

const COLUMNS = `
  b.id, b.user_id AS "userId", u.full_name AS "userName", u.email AS "userEmail",
  b.class_id AS "classId", c.name AS "className", t.full_name AS "trainerName",
  c.class_date AS "classDate", c.start_time AS "startTime", c.end_time AS "endTime",
  c.status AS "classStatus",
  b.booking_date AS "bookingDate", b.status`;

const FROM = `FROM bookings b
  JOIN users u ON u.id = b.user_id
  JOIN gym_classes c ON c.id = b.class_id
  JOIN trainers t ON t.id = c.trainer_id`;

// POST /bookings — exact 8-step sequence from API_CONTRACT.md §11.1
route("POST", "/bookings", "MEMBER", async ({ res, user, body, now }) => {
  const classId = requireInt(body, "classId", { label: "Class" });

  const booking = await withTransaction(async (client) => {
    // 2. Lock the class row first: serialises every booking attempt for it.
    const cls = await client.query(
      `SELECT id, capacity, status, class_date AS "classDate", start_time AS "startTime"
         FROM gym_classes WHERE id = $1 FOR UPDATE`,
      [classId]
    );
    if (!cls.rows[0]) throw errors.notFound("Class");
    const c = cls.rows[0];

    // 3. Valid active subscription (dynamic check).
    const sub = await client.query(
      `SELECT id FROM subscriptions
        WHERE user_id = $1 AND status = 'ACTIVE' AND $2::date BETWEEN start_date AND end_date
        LIMIT 1`,
      [user.id, now.date]
    );
    if (sub.rowCount === 0) throw errors.subscriptionRequired();

    // 4. Class must be SCHEDULED and still in the future.
    const inFuture =
      c.classDate > now.date || (c.classDate === now.date && c.startTime > now.time);
    if (c.status !== "SCHEDULED" || !inFuture) throw errors.classNotBookable();

    // 5. No existing active booking by this member for this class.
    const dup = await client.query(
      `SELECT COUNT(*)::int AS n FROM bookings
        WHERE user_id = $1 AND class_id = $2 AND status = 'BOOKED'`,
      [user.id, classId]
    );
    if (dup.rows[0].n > 0) throw errors.duplicateBooking();

    // 6. Remaining capacity.
    const count = await client.query(
      `SELECT COUNT(*)::int AS n FROM bookings WHERE class_id = $1 AND status = 'BOOKED'`,
      [classId]
    );
    if (count.rows[0].n >= c.capacity) throw errors.classFull();

    // 7. Insert a brand-new row (previous cancellations stay in history).
    const ins = await client.query(
      `INSERT INTO bookings (user_id, class_id, status) VALUES ($1, $2, 'BOOKED')
       RETURNING id, class_id AS "classId", booking_date AS "bookingDate", status`,
      [user.id, classId]
    );
    return ins.rows[0]; // 8. COMMIT happens in withTransaction
  });

  sendJson(res, 201, { message: "Class booked successfully", booking });
});

// GET /bookings/my
route("GET", "/bookings/my", "MEMBER", async ({ res, user }) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} ${FROM} WHERE b.user_id = $1
      ORDER BY c.class_date DESC, c.start_time DESC, b.id DESC`,
    [user.id]
  );
  sendJson(res, 200, rows.map(stripUser));
});

function stripUser(row) {
  const { userId, userName, userEmail, ...rest } = row;
  return rest;
}

// GET /bookings?classId=1&status=BOOKED&userId=15
route("GET", "/bookings", "ADMIN", async ({ res, query: q }) => {
  const params = [];
  const conditions = [];
  if (q.classId) {
    params.push(idParam(q.classId, "Class"));
    conditions.push(`b.class_id = $${params.length}`);
  }
  if (q.userId) {
    params.push(idParam(q.userId, "User"));
    conditions.push(`b.user_id = $${params.length}`);
  }
  if (q.status) {
    const status = q.status.toUpperCase();
    if (!["BOOKED", "CANCELLED"].includes(status)) throw errors.validation("status must be BOOKED or CANCELLED.");
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT ${COLUMNS} ${FROM} ${where} ORDER BY c.class_date DESC, c.start_time DESC, b.id DESC`,
    params
  );
  sendJson(res, 200, rows);
});

// PUT /bookings/:id/cancel — owner (before the class starts) or admin
route("PUT", "/bookings/:id/cancel", "AUTH", async ({ res, user, params, now }) => {
  const id = idParam(params.id, "Booking");
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT b.id, b.user_id AS "userId", b.status,
              c.class_date AS "classDate", c.start_time AS "startTime"
         FROM bookings b JOIN gym_classes c ON c.id = b.class_id
        WHERE b.id = $1 FOR UPDATE OF b`,
      [id]
    );
    const b = rows[0];
    if (!b) throw errors.notFound("Booking");
    if (user.role !== "ADMIN" && b.userId !== user.id) {
      throw errors.accessDenied("You can only cancel your own bookings.");
    }
    if (b.status === "CANCELLED") {
      throw errors.bookingNotCancellable("This booking is already cancelled.");
    }
    if (user.role !== "ADMIN") {
      const started = b.classDate < now.date || (b.classDate === now.date && b.startTime <= now.time);
      if (started) throw errors.bookingNotCancellable("This class has already started.");
    }
    await client.query("UPDATE bookings SET status = 'CANCELLED' WHERE id = $1", [id]);
    return { bookingId: id, status: "CANCELLED" };
  });
  sendJson(res, 200, { message: "Booking cancelled successfully", ...result });
});
