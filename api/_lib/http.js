// HTTP helpers shared by every route: JSON responses, body parsing and the
// standard error envelope { error: "CODE", message: "..." } from API_CONTRACT.md.

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const errors = {
  validation: (message) => new ApiError(400, "VALIDATION_ERROR", message),
  invalidCurrentPassword: () =>
    new ApiError(400, "INVALID_CURRENT_PASSWORD", "The current password is incorrect."),
  classNotBookable: (message = "Class is not available for booking.") =>
    new ApiError(400, "CLASS_NOT_BOOKABLE", message),
  bookingNotCancellable: (message) => new ApiError(400, "BOOKING_NOT_CANCELLABLE", message),
  authRequired: () =>
    new ApiError(401, "AUTHENTICATION_REQUIRED", "You need to log in to access this resource."),
  invalidCredentials: () =>
    new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email or password."),
  accessDenied: (message = "You do not have permission to access this resource.") =>
    new ApiError(403, "ACCESS_DENIED", message),
  subscriptionRequired: () =>
    new ApiError(403, "SUBSCRIPTION_REQUIRED", "Active subscription required."),
  notFound: (what = "Resource") =>
    new ApiError(404, "RESOURCE_NOT_FOUND", `${what} not found.`),
  duplicateBooking: () =>
    new ApiError(409, "DUPLICATE_BOOKING", "You have already booked this class."),
  classFull: () => new ApiError(409, "CLASS_FULL", "Class is full."),
  emailExists: () =>
    new ApiError(409, "EMAIL_ALREADY_EXISTS", "This email address is already in use."),
  duplicate: (message) => new ApiError(409, "DUPLICATE_RESOURCE", message),
  internal: () =>
    new ApiError(500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred. Please try again."),
};

export function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=UTF-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(payload);
}

export function sendNoContent(res) {
  res.statusCode = 204;
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

export function sendError(res, err) {
  if (err instanceof ApiError) {
    sendJson(res, err.status, { error: err.code, message: err.message });
    return;
  }
  console.error("[api] unhandled error:", err);
  const e = errors.internal();
  sendJson(res, e.status, { error: e.code, message: e.message });
}

const MAX_BODY_BYTES = 64 * 1024;

/**
 * Read and parse a JSON request body. Works both on Vercel (where req.body
 * may already be parsed) and on a plain Node http server.
 */
export async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      return parseJson(req.body);
    }
    if (Buffer.isBuffer(req.body)) {
      return parseJson(req.body.toString("utf8"));
    }
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw errors.validation("Request body is too large.");
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return parseJson(Buffer.concat(chunks).toString("utf8"));
}

function parseJson(text) {
  if (!text || !text.trim()) return {};
  try {
    const value = JSON.parse(text);
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("not an object");
    }
    return value;
  } catch {
    throw errors.validation("Request body must be a valid JSON object.");
  }
}

/** Parse the cookie header into an object. */
export function parseCookies(req) {
  const header = req.headers?.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}
