// Runs the real-Postgres integration tests. They change stock and create users, so they refuse to run against a remote database.
import { spawnSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
let host = "";
try { host = new URL(url).hostname; } catch {}
const local = ["localhost", "127.0.0.1", "::1", "postgres", "db"].includes(host);
if (!url || (!local && process.env.ALLOW_DB_TESTS !== "1")) {
  console.error(`Refusing to run: DATABASE_URL host "${host || "(unset)"}" is not local.\nUse a throwaway database. To override on purpose, set ALLOW_DB_TESTS=1.`);
  process.exit(2);
}
const r = spawnSync("npx", ["vitest", "run", "integration.test", "--no-file-parallelism"], { stdio: "inherit", shell: true, env: { ...process.env, RUN_DB_TESTS: "1" } });
process.exit(r.status ?? 1);
