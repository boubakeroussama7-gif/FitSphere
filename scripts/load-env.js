// Loads ./.env into process.env for local scripts (no-op when the file is
// missing, e.g. on Vercel where variables are injected by the platform).
import { existsSync } from "node:fs";

export function loadEnv() {
  if (existsSync(".env") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env");
  }
}
