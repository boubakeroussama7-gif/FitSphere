// Database access — a single shared pg Pool per serverless instance.
//
// Every query goes through `query()` or `withTransaction()`. Row columns are
// aliased to camelCase directly in SQL, so results can be returned as JSON
// without a mapping layer.
import pg from "pg";

const { Pool, types } = pg;

// Return simple JS values instead of pg's defaults:
//   int8 -> number, numeric -> number, date/time -> plain strings,
//   timestamp (without tz) -> ISO-8601 string.
types.setTypeParser(20, (v) => Number(v)); // int8 (BIGINT / BIGSERIAL)
types.setTypeParser(1700, (v) => Number(v)); // numeric
types.setTypeParser(1082, (v) => v); // date  -> "YYYY-MM-DD"
types.setTypeParser(1083, (v) => v); // time  -> "HH:mm:ss"
types.setTypeParser(1114, (v) => v.replace(" ", "T")); // timestamp -> "YYYY-MM-DDTHH:mm:ss"

let pool;

export function getConnectionString() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (!url || !url.trim()) {
    throw new Error(
      "Missing required environment variable: DATABASE_URL (PostgreSQL connection string)."
    );
  }
  return url.trim();
}

function sslConfig(connectionString) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  if (local || process.env.DATABASE_SSL === "disable") return false;
  // Managed providers (Neon, Supabase, Vercel Postgres) present valid public
  // certificates. Set DATABASE_SSL=no-verify only for providers that don't.
  if (process.env.DATABASE_SSL === "no-verify" || /sslmode=no-verify/.test(connectionString)) {
    return { rejectUnauthorized: false };
  }
  return true;
}

export function getPool() {
  if (!pool) {
    const connectionString = getConnectionString();
    pool = new Pool({
      connectionString,
      ssl: sslConfig(connectionString),
      max: 3, // serverless: keep the footprint per instance small
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    pool.on("error", (err) => {
      console.error("[db] idle client error:", err.message);
    });
  }
  return pool;
}

/** Run a single parameterised query on the pool. */
export async function query(text, params = []) {
  return getPool().query(text, params);
}

/**
 * Run `fn(client)` inside a transaction. Commits when fn resolves, rolls back
 * when it throws (the error is re-thrown to the caller).
 */
export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* connection already broken; nothing more to do */
    }
    throw err;
  } finally {
    client.release();
  }
}

/** True when a pg error is a unique-constraint violation. */
export function isUniqueViolation(err) {
  return err && err.code === "23505";
}
