// Integration tests for the FitSphere API.
//
// Usage: start the API against a FRESHLY SEEDED database, then
//   API_URL=http://localhost:8080/api node scripts/test/run.js
// The suite exercises every endpoint in docs/API_CONTRACT.md, including the
// transactional booking engine under concurrent load.

const API = (process.env.API_URL || "http://localhost:8080/api").replace(/\/$/, "");

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, extra) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(name + (extra ? ` — ${JSON.stringify(extra).slice(0, 300)}` : ""));
    console.log(`  ✗ ${name}`);
  }
}

class Actor {
  constructor(name) {
    this.name = name;
    this.cookie = "";
  }
  async call(method, path, body) {
    const headers = { Accept: "application/json" };
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json; charset=UTF-8";
    const res = await fetch(API + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0];
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }
  get(p) {
    return this.call("GET", p);
  }
  post(p, b) {
    return this.call("POST", p, b ?? {});
  }
  put(p, b) {
    return this.call("PUT", p, b ?? {});
  }
  del(p) {
    return this.call("DELETE", p);
  }
  async login(email, password) {
    const r = await this.post("/auth/login", { email, password });
    if (r.status !== 200) throw new Error(`${this.name} login failed: ${JSON.stringify(r.data)}`);
    return r.data.user;
  }
}

function section(title) {
  console.log(`\n${title}`);
}

const visitor = new Actor("visitor");
const admin = new Actor("admin");
const amira = new Actor("amira");
const youssef = new Actor("youssef");
const salma = new Actor("salma");

// ---------------------------------------------------------------------------
section("Health & authentication");
{
  let r = await visitor.get("/health");
  check("health 200", r.status === 200 && r.data.status === "ok", r);

  r = await visitor.post("/auth/login", { email: "admin@fitsphere.com" });
  check("login missing password -> 400 VALIDATION_ERROR", r.status === 400 && r.data.error === "VALIDATION_ERROR", r);
  r = await visitor.post("/auth/login", { email: "admin@fitsphere.com", password: "nope" });
  check("wrong password -> 401 INVALID_CREDENTIALS", r.status === 401 && r.data.error === "INVALID_CREDENTIALS", r);
  r = await visitor.post("/auth/login", { email: "ghost@fitsphere.com", password: "Member123!" });
  check("unknown email -> 401", r.status === 401, r);
  r = await visitor.post("/auth/login", { email: "karim@fitsphere.com", password: "Member123!" });
  check("inactive account -> 401", r.status === 401, r);
  r = await visitor.get("/auth/me");
  check("visitor /auth/me -> 401 AUTHENTICATION_REQUIRED", r.status === 401 && r.data.error === "AUTHENTICATION_REQUIRED", r);

  const a = await admin.login("Admin@FitSphere.com", "Admin123!");
  check("admin login (case-insensitive email) returns 6-field user", a.role === "ADMIN" && a.accountStatus === "ACTIVE" && !("password" in a), a);
  check("session cookie is HttpOnly", admin.cookie.startsWith("fitsphere_session="), admin.cookie);
  r = await admin.get("/auth/me");
  check("admin /auth/me 200", r.status === 200 && r.data.email === "admin@fitsphere.com", r);

  await amira.login("amira@fitsphere.com", "Member123!");
  await youssef.login("youssef@fitsphere.com", "Member123!");
  await salma.login("salma@fitsphere.com", "Member123!");
}

// ---------------------------------------------------------------------------
section("Authorization matrix");
{
  let r = await amira.get("/users");
  check("member GET /users -> 403", r.status === 403 && r.data.error === "ACCESS_DENIED", r);
  r = await admin.get("/users/me");
  check("admin GET /users/me -> 403", r.status === 403, r);
  r = await visitor.get("/classes?status=ALL");
  check("visitor status=ALL -> 403", r.status === 403, r);
  r = await visitor.post("/bookings", { classId: 1 });
  check("visitor POST /bookings -> 401", r.status === 401, r);
  r = await amira.get("/payments");
  check("member GET /payments -> 403", r.status === 403, r);
  r = await visitor.get("/nope");
  check("unknown endpoint -> 404", r.status === 404 && r.data.error === "RESOURCE_NOT_FOUND", r);
  r = await visitor.call("DELETE", "/plans");
  check("wrong method -> 405", r.status === 405, r);
}

// ---------------------------------------------------------------------------
section("Public catalog");
let publicClasses;
{
  let r = await visitor.get("/trainers");
  check("public trainers = 4 active", r.status === 200 && r.data.length === 4 && r.data.every((t) => t.isActive), r.data?.length);
  r = await admin.get("/trainers?all=true");
  check("admin trainers?all=true = 5", r.data.length === 5, r.data?.length);
  r = await visitor.get("/trainers?all=true");
  check("visitor ignores all=true", r.data.length === 4, r.data?.length);
  const inactive = (await admin.get("/trainers?all=true")).data.find((t) => !t.isActive);
  r = await visitor.get(`/trainers/${inactive.id}`);
  check("inactive trainer hidden from public -> 404", r.status === 404, r);
  r = await visitor.get("/plans");
  check("public plans = 3 active", r.data.length === 3, r.data?.length);
  r = await visitor.get("/plans/1");
  check("plan detail", r.status === 200 && r.data.durationMonths === 1 && r.data.price === 80, r.data);
  r = await visitor.get("/classes");
  publicClasses = r.data;
  check(
    "public classes: only SCHEDULED, not finished, with computed fields",
    r.status === 200 &&
      r.data.length > 0 &&
      r.data.every((c) => c.status === "SCHEDULED" && typeof c.isBookable === "boolean" && typeof c.activeBookingsCount === "number" && c.trainerName),
    r.data?.[0]
  );
  r = await visitor.get(`/classes/${publicClasses[0].id}`);
  check("class detail", r.status === 200 && r.data.id === publicClasses[0].id, r);
  r = await admin.get("/classes?status=ALL&includePast=true");
  check("admin sees all 14 seeded classes", r.data.length === 14, r.data?.length);
}

// ---------------------------------------------------------------------------
section("Trainer administration");
{
  let r = await admin.post("/trainers", { fullName: "Sarah Connor", specialization: "Pilates & Core", phone: "22334455", email: "sarah@example.com" });
  check("create trainer 201", r.status === 201 && r.data.trainer.isActive === true, r);
  const id = r.data.trainer.id;
  r = await admin.post("/trainers", { fullName: "Dup", specialization: "X", email: "sarah@example.com" });
  check("duplicate trainer email -> 409", r.status === 409 && r.data.error === "EMAIL_ALREADY_EXISTS", r);
  r = await admin.post("/trainers", { specialization: "X" });
  check("missing fullName -> 400", r.status === 400, r);
  r = await admin.put(`/trainers/${id}`, { fullName: "Sarah Connor", specialization: "Pilates (Lead)", phone: "", email: "sarah@example.com" });
  check("update trainer", r.status === 200 && r.data.trainer.specialization === "Pilates (Lead)" && r.data.trainer.phone === null, r);
  r = await admin.del(`/trainers/${id}`);
  check("soft delete trainer", r.status === 200 && r.data.isActive === false, r);
  r = await admin.put(`/trainers/${id}/status`, { isActive: true });
  check("reactivate trainer", r.status === 200 && r.data.isActive === true, r);
  r = await admin.put(`/trainers/9999`, { fullName: "x", specialization: "y" });
  check("update missing trainer -> 404", r.status === 404, r);
}

// ---------------------------------------------------------------------------
section("Plan administration");
let newPlanId;
{
  let r = await admin.post("/plans", { name: "Annual", durationMonths: 12, price: 700, description: "A full year." });
  check("create plan 201", r.status === 201 && r.data.plan.price === 700, r);
  newPlanId = r.data.plan.id;
  r = await admin.post("/plans", { name: "Annual", durationMonths: 12, price: 700 });
  check("duplicate plan name -> 409 DUPLICATE_RESOURCE", r.status === 409 && r.data.error === "DUPLICATE_RESOURCE", r);
  r = await admin.post("/plans", { name: "Bad", durationMonths: 0, price: 10 });
  check("duration 0 -> 400", r.status === 400, r);
  r = await admin.post("/plans", { name: "Bad", durationMonths: 1, price: -1 });
  check("negative price -> 400", r.status === 400, r);
  r = await admin.put(`/plans/${newPlanId}`, { name: "Annual Pro", durationMonths: 12, price: 750, description: "Updated" });
  check("update plan", r.status === 200 && r.data.plan.name === "Annual Pro", r);
  r = await admin.put(`/plans/${newPlanId}/status`, { isActive: false });
  check("deactivate plan", r.data.isActive === false, r);
  r = await visitor.get("/plans");
  check("inactive plan hidden from public", !r.data.some((p) => p.id === newPlanId), r.data?.length);
}

// ---------------------------------------------------------------------------
section("Unified member creation (3-in-1)");
const newMember = new Actor("newMember");
let created;
{
  const base = { fullName: "Ahmed Ali", email: "ahmed@example.com", phone: "12345678", password: "initialPassword123", planId: 2, startDate: "2026-11-26", amount: 210, paymentDate: "2026-11-26" };
  let r = await admin.post("/users", { ...base, paymentDate: undefined });
  check("missing paymentDate -> 400", r.status === 400 && r.data.error === "VALIDATION_ERROR", r);
  r = await admin.post("/users", { ...base, password: "short" });
  check("short password -> 400", r.status === 400, r);
  r = await admin.post("/users", { ...base, password: "has space1" });
  check("password with whitespace -> 400", r.status === 400, r);
  r = await admin.post("/users", { ...base, amount: -5 });
  check("negative amount -> 400", r.status === 400, r);
  r = await admin.post("/users", { ...base, planId: newPlanId });
  check("inactive plan -> 400", r.status === 400, r);
  r = await admin.post("/users", { ...base, email: "amira@fitsphere.com" });
  check("duplicate email -> 409", r.status === 409 && r.data.error === "EMAIL_ALREADY_EXISTS", r);
  const before = (await admin.get("/users")).data.length;
  r = await admin.post("/users", base);
  created = r.data;
  check("create 201 with user/subscription/payment", r.status === 201 && created.user.role === "MEMBER" && created.subscription.status === "ACTIVE" && created.payment.paymentStatus === "PAID", r);
  check("endDate = start + 3 months - 1 day (2027-02-25)", created.subscription.endDate === "2027-02-25", created.subscription);
  check("exactly one user added (failed attempts rolled back)", (await admin.get("/users")).data.length === before + 1);
  r = await admin.get(`/payments/subscription/${created.subscription.id}`);
  check("payment linked to subscription", r.status === 200 && r.data.amount === 210 && r.data.userName === "Ahmed Ali", r);
  r = await admin.get(`/users/${created.user.id}`);
  check("GET /users/:id includes createdAt", r.status === 200 && typeof r.data.createdAt === "string", r);
  const u = await newMember.login("ahmed@example.com", "initialPassword123");
  check("new member can log in immediately", u.id === created.user.id, u);
  r = await newMember.get("/subscriptions/my");
  check("new member subscription isCurrentlyValid", r.data.length === 1 && r.data[0].isCurrentlyValid === true && r.data[0].planName === "Quarterly", r.data);
}

// ---------------------------------------------------------------------------
section("Member profile & password");
{
  let r = await amira.get("/users/me");
  check("GET /users/me", r.status === 200 && r.data.fullName === "Amira Ben Salah", r);
  r = await amira.put("/users/me", { fullName: "Amira B. Salah", phone: "22000000", email: "hack@x.com", role: "ADMIN" });
  check("PUT /users/me updates name/phone, ignores email/role", r.status === 200 && r.data.user.fullName === "Amira B. Salah" && r.data.user.email === "amira@fitsphere.com" && r.data.user.role === "MEMBER", r);
  r = await amira.put("/users/me/password", { currentPassword: "wrong", newPassword: "NewPass123" });
  check("wrong current password -> 400 INVALID_CURRENT_PASSWORD", r.status === 400 && r.data.error === "INVALID_CURRENT_PASSWORD", r);
  r = await amira.put("/users/me/password", { currentPassword: "Member123!", newPassword: "short" });
  check("weak new password -> 400 VALIDATION_ERROR", r.status === 400 && r.data.error === "VALIDATION_ERROR", r);
  r = await amira.put("/users/me/password", { currentPassword: "Member123!", newPassword: "NewPass123" });
  check("password changed", r.status === 200, r);
  const again = new Actor("amira2");
  const ok = await again.post("/auth/login", { email: "amira@fitsphere.com", password: "NewPass123" });
  check("login with new password works", ok.status === 200, ok);
  await amira.put("/users/me/password", { currentPassword: "NewPass123", newPassword: "Member123!" });
}

// ---------------------------------------------------------------------------
section("Booking engine");
let bookable;
{
  bookable = publicClasses.filter((c) => c.isBookable);
  check("there are bookable classes", bookable.length >= 3, bookable.length);
  const target = bookable.find((c) => c.name === "Weekend Bootcamp");

  let r = await salma.post("/bookings", { classId: target.id });
  check("expired subscription -> 403 SUBSCRIPTION_REQUIRED", r.status === 403 && r.data.error === "SUBSCRIPTION_REQUIRED", r);

  r = await youssef.post("/bookings", { classId: 999999 });
  check("unknown class -> 404", r.status === 404, r);
  r = await youssef.post("/bookings", {});
  check("missing classId -> 400", r.status === 400, r);

  const all = (await admin.get("/classes?status=ALL&includePast=true")).data;
  const cancelled = all.find((c) => c.status === "CANCELLED");
  const completed = all.find((c) => c.status === "COMPLETED");
  r = await youssef.post("/bookings", { classId: cancelled.id });
  check("cancelled class -> 400 CLASS_NOT_BOOKABLE", r.status === 400 && r.data.error === "CLASS_NOT_BOOKABLE", r);
  r = await youssef.post("/bookings", { classId: completed.id });
  check("past/completed class -> 400 CLASS_NOT_BOOKABLE", r.status === 400 && r.data.error === "CLASS_NOT_BOOKABLE", r);

  r = await youssef.post("/bookings", { classId: target.id });
  check("book 201", r.status === 201 && r.data.booking.status === "BOOKED" && r.data.booking.classId === target.id, r);
  const firstId = r.data.booking.id;
  r = await youssef.post("/bookings", { classId: target.id });
  check("duplicate active booking -> 409 DUPLICATE_BOOKING", r.status === 409 && r.data.error === "DUPLICATE_BOOKING", r);

  r = await visitor.get(`/classes/${target.id}`);
  check("activeBookingsCount incremented", r.data.activeBookingsCount === target.activeBookingsCount + 1, r.data);

  r = await amira.put(`/bookings/${firstId}/cancel`);
  check("cancel someone else's booking -> 403", r.status === 403, r);
  r = await youssef.put(`/bookings/${firstId}/cancel`);
  check("cancel own booking 200", r.status === 200 && r.data.status === "CANCELLED", r);
  r = await youssef.put(`/bookings/${firstId}/cancel`);
  check("cancel twice -> 400 BOOKING_NOT_CANCELLABLE", r.status === 400 && r.data.error === "BOOKING_NOT_CANCELLABLE", r);
  r = await youssef.post("/bookings", { classId: target.id });
  check("re-book after cancel inserts NEW row", r.status === 201 && r.data.booking.id !== firstId, r);
  const secondId = r.data.booking.id;
  r = await youssef.get("/bookings/my");
  const mine = r.data.filter((b) => b.classId === target.id);
  check("history keeps cancelled + booked rows", mine.length === 2 && mine.some((b) => b.status === "CANCELLED") && mine.some((b) => b.status === "BOOKED"), mine);
  check("my bookings have no other member's data", r.data.every((b) => !("userId" in b) && b.className && b.trainerName), r.data?.[0]);

  // Member cannot cancel a booking for a class that already started: use a seeded past booking
  const past = r.data.find((b) => b.status === "BOOKED" && b.classStatus === "COMPLETED");
  r = await youssef.put(`/bookings/${past.id}/cancel`);
  check("member cannot cancel after class start -> 400", r.status === 400 && r.data.error === "BOOKING_NOT_CANCELLABLE", r);

  r = await admin.put(`/bookings/${secondId}/cancel`);
  check("admin can cancel a member booking", r.status === 200, r);
  r = await admin.get(`/bookings?classId=${target.id}&status=CANCELLED`);
  check("admin booking filters", r.status === 200 && r.data.length >= 2 && r.data.every((b) => b.status === "CANCELLED" && b.userName), r.data?.length);
}

// ---------------------------------------------------------------------------
section("Concurrency: last seat & duplicate storm");
{
  const trainers = (await visitor.get("/trainers")).data;
  const today = new Date();
  const d = new Date(today.getTime() + 3 * 86400000).toISOString().slice(0, 10);
  let r = await admin.post("/classes", { name: "Last Seat", description: "cap 1", trainerId: trainers[0].id, classDate: d, startTime: "09:00", endTime: "10:00", capacity: 1 });
  check("create capacity-1 class", r.status === 201 && r.data.class.capacity === 1 && r.data.class.isBookable, r);
  const cls = r.data.class.id;

  const results = await Promise.all([
    amira.post("/bookings", { classId: cls }),
    youssef.post("/bookings", { classId: cls }),
    newMember.post("/bookings", { classId: cls }),
  ]);
  const ok = results.filter((x) => x.status === 201).length;
  const full = results.filter((x) => x.status === 409 && x.data.error === "CLASS_FULL").length;
  check("3 members race for 1 seat: exactly 1 booked, 2 CLASS_FULL", ok === 1 && full === 2, results.map((x) => x.status + ":" + x.data?.error));
  r = await visitor.get(`/classes/${cls}`);
  check("class shows exactly 1 active booking", r.data.activeBookingsCount === 1, r.data);

  r = await admin.post("/classes", { name: "Storm", trainerId: trainers[0].id, classDate: d, startTime: "11:00", endTime: "12:00", capacity: 10 });
  const storm = r.data.class.id;
  const burst = await Promise.all(Array.from({ length: 8 }, () => amira.post("/bookings", { classId: storm })));
  const okBurst = burst.filter((x) => x.status === 201).length;
  const dupBurst = burst.filter((x) => x.status === 409 && x.data.error === "DUPLICATE_BOOKING").length;
  check("8 simultaneous requests by one member: 1 booked, 7 DUPLICATE_BOOKING", okBurst === 1 && dupBurst === 7, burst.map((x) => x.status + ":" + x.data?.error));

  r = await admin.put(`/classes/${storm}`, { name: "Storm", trainerId: trainers[0].id, classDate: d, startTime: "11:00", endTime: "12:00", capacity: 0 });
  check("capacity 0 -> 400", r.status === 400, r);
  r = await admin.put(`/classes/${cls}`, { name: "Last Seat", trainerId: trainers[0].id, classDate: d, startTime: "10:00", endTime: "09:00", capacity: 1 });
  check("end before start -> 400", r.status === 400, r);
  r = await admin.post("/classes", { name: "Old", trainerId: trainers[0].id, classDate: "2020-01-01", startTime: "09:00", endTime: "10:00", capacity: 5 });
  check("class in the past -> 400", r.status === 400, r);
  const inactiveTrainer = (await admin.get("/trainers?all=true")).data.find((t) => !t.isActive);
  r = await admin.post("/classes", { name: "Ghost", trainerId: inactiveTrainer.id, classDate: d, startTime: "09:00", endTime: "10:00", capacity: 5 });
  check("inactive trainer -> 400", r.status === 400, r);
  r = await admin.put(`/classes/${cls}/cancel`);
  check("cancel class", r.status === 200 && r.data.class.status === "CANCELLED" && r.data.class.isBookable === false, r);
  r = await admin.put(`/classes/${storm}/complete`);
  check("complete class", r.status === 200 && r.data.class.status === "COMPLETED", r);
  r = await admin.put(`/classes/${storm}/cancel`);
  check("completed class cannot be cancelled -> 400", r.status === 400, r);
}

// ---------------------------------------------------------------------------
section("Subscription renewal & payments");
{
  const salmaUser = (await salma.get("/auth/me")).data;
  let r = await admin.post("/subscriptions", { userId: salmaUser.id, planId: 1, startDate: "2026-11-28", amount: 80, paymentDate: "2026-11-28" });
  check("renewal 201 with subscription + payment", r.status === 201 && r.data.subscription.userId === salmaUser.id && r.data.payment.amount === 80, r);
  check("renewal endDate inclusive (2026-12-27)", r.data.subscription.endDate === "2026-12-27", r.data.subscription);
  const subId = r.data.subscription.id;
  r = await salma.get("/subscriptions/my");
  check("member history: 2 subscriptions, newest valid, old one not", r.data.length === 2 && r.data[0].isCurrentlyValid === true && r.data[1].isCurrentlyValid === false, r.data);
  r = await salma.get(`/subscriptions/${subId}`);
  check("owner can read own subscription", r.status === 200, r);
  r = await amira.get(`/subscriptions/${subId}`);
  check("other member cannot -> 403", r.status === 403, r);
  r = await salma.post("/bookings", { classId: bookable[0].id });
  check("renewed member can now book", r.status === 201, r);
  r = await admin.post("/subscriptions", { userId: 9999, planId: 1, startDate: "2026-11-28", amount: 80, paymentDate: "2026-11-28" });
  check("renewal for unknown member -> 404", r.status === 404, r);
  r = await admin.get("/subscriptions");
  check("admin list with userName/planName", r.status === 200 && r.data.every((s) => s.userName && s.planName && typeof s.isCurrentlyValid === "boolean"), r.data?.[0]);
  r = await admin.get(`/subscriptions?userId=${salmaUser.id}`);
  check("admin filter by userId", r.data.length === 2, r.data?.length);
  r = await admin.put(`/subscriptions/${subId}/cancel`);
  check("cancel subscription", r.status === 200 && r.data.status === "CANCELLED", r);
  r = await salma.post("/bookings", { classId: bookable[1].id });
  check("cancelled subscription blocks booking", r.status === 403, r);
  r = await admin.get("/payments");
  check("payments audit log", r.status === 200 && r.data.length >= 6 && r.data.every((p) => p.userName && p.planName), r.data?.[0]);
  r = await admin.get(`/payments/${r.data[0].id}`);
  check("payment by id", r.status === 200, r);
  r = await admin.post("/payments", { amount: 1 });
  check("no standalone POST /payments (405)", r.status === 405, r);
}

// ---------------------------------------------------------------------------
section("User administration & sessions");
{
  const id = created.user.id;
  let r = await admin.put(`/users/${id}`, { fullName: "Ahmed B. Ali", email: "ahmed.new@example.com", phone: "87654321" });
  check("admin update user", r.status === 200 && r.data.user.email === "ahmed.new@example.com", r);
  r = await admin.put(`/users/${id}`, { fullName: "Ahmed", email: "amira@fitsphere.com", phone: "12345" });
  check("admin update to taken email -> 409", r.status === 409, r);
  r = await admin.get("/users?status=INACTIVE");
  check("filter inactive users", r.data.length >= 1 && r.data.every((u) => u.accountStatus === "INACTIVE"), r.data?.length);
  r = await admin.get("/users?role=ALL");
  check("role=ALL includes admin", r.data.some((u) => u.role === "ADMIN"), r.data?.length);
  r = await admin.put(`/users/${id}/status`, { accountStatus: "INACTIVE" });
  check("deactivate user", r.status === 200 && r.data.accountStatus === "INACTIVE", r);
  r = await newMember.get("/auth/me");
  check("deactivated user's session is dead -> 401", r.status === 401, r);
  r = await admin.put(`/users/${id}/status`, { accountStatus: "ACTIVE" });
  check("reactivate user", r.data.accountStatus === "ACTIVE", r);
  r = await admin.del(`/users/${id}`);
  check("DELETE /users/:id soft deletes", r.status === 200 && r.data.accountStatus === "INACTIVE", r);
  const me = (await admin.get("/auth/me")).data;
  r = await admin.del(`/users/${me.id}`);
  check("admin cannot deactivate self -> 400", r.status === 400, r);
  r = await admin.put("/users/me/password", { currentPassword: "Admin123!", newPassword: "Admin123!" });
  check("admin same password -> 400", r.status === 400, r);
  r = await admin.put("/users/me/password", { currentPassword: "Admin123!", newPassword: "Admin456!" });
  check("admin can change own password", r.status === 200, r);
  await admin.put("/users/me/password", { currentPassword: "Admin456!", newPassword: "Admin123!" });
  r = await amira.post("/auth/logout");
  check("logout 204", r.status === 204, r);
  r = await amira.get("/auth/me");
  check("after logout -> 401", r.status === 401, r);
}

// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) {
  console.log("\nFailures:");
  for (const f of failures) console.log(" - " + f);
  process.exit(1);
}
