import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

/** Създава чиста тестова база чрез миграциите. Отказва, ако пътят сочи към основната база. */
export default function setup() {
  const dir = path.resolve(__dirname, "../.test-data");
  const file = path.join(dir, "test.db");
  if (file.includes(`${path.sep}data${path.sep}academy.db`)) throw new Error("Отказано: тестовете не могат да използват основната база.");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(path.join(dir, "storage"), { recursive: true });
  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: `file:${file.replace(/\\/g, "/")}` },
  });
}
