// Server-side sessions stored in PostgreSQL.
//
// The browser receives an opaque random token in an HttpOnly cookie. Only a
// SHA-256 hash of that token is stored in the `sessions` table, so a database
// leak does not hand out usable sessions. Logout deletes the row, which
// invalidates the cookie immediately — the behaviour of a classic HttpSession.
import { createHash, randomBytes } from "node:crypto";
import { query } from "./db.js";
import { parseCookies } from "./http.js";

export const COOKIE_NAME = "fitsphere_session";
const SESSION_DAYS = 7;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

const USER_COLUMNS = `u.id, u.full_name AS "fullName", u.email, u.phone, u.role,
  u.account_status AS "accountStatus"`;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

/** Create a session row for the user and return the raw token for the cookie. */
export async function createSession(userId, client) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_MS);
  const run = client ? client.query.bind(client) : query;
  // Opportunistic cleanup of expired sessions (cheap thanks to the index).
  await run("DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP");
  await run("INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)", [
    hashToken(token),
    userId,
    expiresAt,
  ]);
  return token;
}

/** Resolve the request's session cookie to a user, or null. */
export async function getSessionUser(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const { rows } = await query(
    `SELECT ${USER_COLUMNS}
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
    [hashToken(token)]
  );
  const user = rows[0];
  if (!user) return null;
  // A deactivated account loses access immediately, even with a live session.
  if (user.accountStatus !== "ACTIVE") return null;
  return user;
}

export async function destroySession(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return;
  await query("DELETE FROM sessions WHERE id = $1", [hashToken(token)]);
}

function isSecureRequest(req) {
  const proto = req.headers["x-forwarded-proto"];
  if (proto) return String(proto).split(",")[0].trim() === "https";
  return Boolean(req.socket && req.socket.encrypted);
}

export function setSessionCookie(req, res, token) {
  const attrs = [
    `${COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ];
  if (isSecureRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

export function clearSessionCookie(req, res) {
  const attrs = [`${COOKIE_NAME}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (isSecureRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}
