// Base API client. Every request goes through here so that session cookies
// (`credentials: "include"`), JSON headers and error handling are consistent.
//
// In production the API is served from the same origin (/api). For local
// development Vite proxies /api to the local API server, so the default base
// URL works everywhere. Override with VITE_API_BASE_URL if needed.
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, { method = "GET", body, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json; charset=UTF-8";

  let response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return null;

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const code = data?.error || "REQUEST_FAILED";
    const message = data?.message || `Request failed (${response.status}).`;
    throw new ApiError(response.status, code, message);
  }
  return data;
}

export const api = {
  get: (path, opts) => apiRequest(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: "POST", body: body ?? {} }),
  put: (path, body, opts) => apiRequest(path, { ...opts, method: "PUT", body: body ?? {} }),
  delete: (path, opts) => apiRequest(path, { ...opts, method: "DELETE" }),
};

/** Build a query string from an object, skipping empty values. */
export function qs(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!entries.length) return "";
  return "?" + new URLSearchParams(entries).toString();
}
