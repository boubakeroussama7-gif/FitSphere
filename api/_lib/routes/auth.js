// Authentication: login, session identity, logout.
import bcrypt from "bcryptjs";
import { query } from "../db.js";
import { errors, sendJson, sendNoContent } from "../http.js";
import { route } from "../router.js";
import {
  clearSessionCookie,
  createSession,
  destroySession,
  setSessionCookie,
} from "../session.js";

// POST /auth/login
route("POST", "/auth/login", "PUBLIC", async ({ req, res, body }) => {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) throw errors.validation("Email and password are required.");

  const { rows } = await query(
    `SELECT id, full_name AS "fullName", email, phone, role,
            account_status AS "accountStatus", password
       FROM users WHERE email = $1`,
    [email]
  );
  const user = rows[0];
  // Compare against a dummy hash when the user does not exist so response
  // timing does not reveal which emails are registered.
  const hash = user ? user.password : "$2a$10$Ar0XFb4yweO8F.D6KsJlU.Kz75zw1uLhEssNWSG9MKnboQpOw5vmy";
  const ok = await bcrypt.compare(password, hash);
  if (!user || !ok || user.accountStatus !== "ACTIVE") throw errors.invalidCredentials();

  const token = await createSession(user.id);
  setSessionCookie(req, res, token);
  delete user.password;
  sendJson(res, 200, { message: "Login successful", user });
});

// GET /auth/me
route("GET", "/auth/me", "AUTH", async ({ res, user }) => {
  sendJson(res, 200, user);
});

// POST /auth/logout
route("POST", "/auth/logout", "AUTH", async ({ req, res }) => {
  await destroySession(req);
  clearSessionCookie(req, res);
  sendNoContent(res);
});
