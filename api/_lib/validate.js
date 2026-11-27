// Input validation helpers. Every helper throws a 400 VALIDATION_ERROR with a
// message that names the offending field, so the frontend can show it as-is.
import { errors } from "./http.js";
import { normalizeDate, normalizeTime } from "./time.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireString(body, key, { max = 255, min = 1, label = key } = {}) {
  const raw = body[key];
  if (raw === undefined || raw === null) throw errors.validation(`${label} is required.`);
  if (typeof raw !== "string") throw errors.validation(`${label} must be text.`);
  const value = raw.trim();
  if (value.length < min) throw errors.validation(`${label} is required.`);
  if (value.length > max) throw errors.validation(`${label} must be at most ${max} characters.`);
  return value;
}

export function optionalString(body, key, { max = 255, label = key } = {}) {
  const raw = body[key];
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== "string") throw errors.validation(`${label} must be text.`);
  const value = raw.trim();
  if (value === "") return null;
  if (value.length > max) throw errors.validation(`${label} must be at most ${max} characters.`);
  return value;
}

export function requireEmail(body, key = "email", label = "Email") {
  const value = requireString(body, key, { max: 150, label }).toLowerCase();
  if (!EMAIL_RE.test(value)) throw errors.validation(`${label} is not a valid email address.`);
  return value;
}

export function optionalEmail(body, key = "email", label = "Email") {
  const value = optionalString(body, key, { max: 150, label });
  if (value === null) return null;
  const email = value.toLowerCase();
  if (!EMAIL_RE.test(email)) throw errors.validation(`${label} is not a valid email address.`);
  return email;
}

export function optionalPhone(body, key = "phone") {
  const value = optionalString(body, key, { max: 20, label: "Phone" });
  if (value !== null && !/^[0-9+() .-]{4,20}$/.test(value)) {
    throw errors.validation("Phone must contain only digits, spaces, +, -, ( ).");
  }
  return value;
}

export function requireInt(body, key, { min = 1, label = key } = {}) {
  const raw = body[key];
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (!Number.isInteger(value)) throw errors.validation(`${label} must be a whole number.`);
  if (value < min) throw errors.validation(`${label} must be at least ${min}.`);
  return value;
}

export function requireAmount(body, key, { label = key } = {}) {
  const raw = body[key];
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw errors.validation(`${label} must be a number.`);
  }
  if (value < 0) throw errors.validation(`${label} must not be negative.`);
  if (value > 99_999_999.99) throw errors.validation(`${label} is too large.`);
  return Math.round(value * 100) / 100;
}

export function requireDate(body, key, { label = key } = {}) {
  const value = normalizeDate(body[key]);
  if (!value) throw errors.validation(`${label} must be a valid date (YYYY-MM-DD).`);
  return value;
}

export function requireTime(body, key, { label = key } = {}) {
  const value = normalizeTime(body[key]);
  if (!value) throw errors.validation(`${label} must be a valid time (HH:mm).`);
  return value;
}

export function requireEnum(body, key, allowed, { label = key } = {}) {
  const raw = body[key];
  const value = typeof raw === "string" ? raw.trim().toUpperCase() : raw;
  if (!allowed.includes(value)) {
    throw errors.validation(`${label} must be one of: ${allowed.join(", ")}.`);
  }
  return value;
}

export function requireBoolean(body, key, { label = key } = {}) {
  const raw = body[key];
  if (typeof raw === "boolean") return raw;
  if (raw === "true") return true;
  if (raw === "false") return false;
  throw errors.validation(`${label} must be true or false.`);
}

/** Password policy: at least 6 characters, no whitespace. */
export function requirePassword(body, key, { label = "Password" } = {}) {
  const raw = body[key];
  if (typeof raw !== "string" || raw.length === 0) throw errors.validation(`${label} is required.`);
  if (raw.length < 6) throw errors.validation(`${label} must be at least 6 characters.`);
  if (/\s/.test(raw)) throw errors.validation(`${label} cannot contain spaces.`);
  if (raw.length > 72) throw errors.validation(`${label} must be at most 72 characters.`);
  return raw;
}

/** Parse a positive integer path parameter or throw 404. */
export function idParam(value, what = "Resource") {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw errors.notFound(what);
  return n;
}
