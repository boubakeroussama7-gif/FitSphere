// Zero-touch database setup.
//
// On the first request handled by a serverless instance we make sure the
// schema exists, and seed demo data if the database is completely empty.
// A PostgreSQL advisory lock guarantees that two cold-starting instances
// never run the scripts at the same time. The check is memoised per instance,
// so steady-state requests pay nothing.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getPool } from "./db.js";

const LOCK_KEY = 727_001; // arbitrary application-wide lock id
const here = dirname(fileURLToPath(import.meta.url));

function readSql(name) {
  // Resolved relative to this file: works locally and inside the Vercel
  // function bundle (database/** is included via vercel.json).
  const candidates = [
    join(here, "..", "..", "database", name),
    join(process.cwd(), "database", name),
  ];
  for (const p of candidates) {
    try {
      return readFileSync(p, "utf8");
    } catch {
      /* try next */
    }
  }
  throw new Error(`Cannot find database/${name}`);
}

let ready;

export function ensureDatabase() {
  if (!ready) {
    ready = runMigration().catch((err) => {
      ready = undefined; // allow a retry on the next request
      throw err;
    });
  }
  return ready;
}

async function runMigration() {
  const client = await getPool().connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    try {
      const { rows } = await client.query(
        "SELECT to_regclass('public.users') AS users, to_regclass('public.sessions') AS sessions"
      );
      const schemaMissing = !rows[0].users || !rows[0].sessions;
      if (schemaMissing) {
        console.log("[db] creating schema");
        await client.query(readSql("schema.sql"));
      }
      const count = await client.query("SELECT COUNT(*)::int AS n FROM users");
      if (count.rows[0].n === 0 && process.env.SKIP_SEED !== "true") {
        console.log("[db] seeding demo data");
        await client.query(readSql("seed.sql"));
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]);
    }
  } finally {
    client.release();
  }
}
