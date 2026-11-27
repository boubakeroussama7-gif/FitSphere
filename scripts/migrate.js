// `npm run db:migrate`: creates the schema (and seeds an empty database) using
// DATABASE_URL from .env or the environment, then exits.
import { loadEnv } from "./load-env.js";

loadEnv();
const { ensureDatabase } = await import("../api/_lib/migrate.js");
const { getPool } = await import("../api/_lib/db.js");

try {
  await ensureDatabase();
  console.log("Database is ready.");
} finally {
  await getPool().end();
}
