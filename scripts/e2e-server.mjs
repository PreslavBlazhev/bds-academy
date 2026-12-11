// Изолиран сървър за E2E тестовете: собствена база (.test-data/e2e), собствено storage и build папка.
// Никога не използва основната база data/academy.db.
import { execSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(ROOT, ".test-data", "e2e");
rmSync(dir, { recursive: true, force: true });
mkdirSync(path.join(dir, "storage"), { recursive: true });
const port = process.env.E2E_PORT ?? "3100";
const env = {
  ...process.env,
  NODE_ENV: "development",
  DATABASE_URL: `file:${path.join(dir, "e2e.db").replace(/\\/g, "/")}`,
  STORAGE_DIR: path.relative(ROOT, path.join(dir, "storage")),
  NEXT_DIST_DIR: ".next-e2e",
  PORT: port,
  APP_URL: `http://localhost:${port}`,
  ALLOW_DEMO_SEED: "true",
  LOCAL_ACCESS_FILE: path.relative(ROOT, path.join(dir, "ACCESS.txt")),
  EMAIL_TRANSPORT: "capture",
};
const run = (cmd) => execSync(cmd, { cwd: ROOT, env, stdio: "inherit" });
run("npx prisma migrate deploy");
run("npx tsx prisma/seed/index.ts");
const child = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "dev", "-p", port], { cwd: ROOT, env, stdio: "inherit" });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 0));
