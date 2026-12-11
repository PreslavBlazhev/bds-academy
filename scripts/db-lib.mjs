// Общи помощни функции за скриптовете за база данни (без външни зависимости освен Prisma).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Чете DATABASE_URL от средата или .env (без да печата други стойности). */
export function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envFile = path.join(ROOT, ".env");
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, "utf8").match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
    if (m) return m[1];
  }
  throw new Error("DATABASE_URL не е зададен.");
}

/** Абсолютен път до SQLite файла. Относителните пътища в Prisma са спрямо папката prisma/. */
export function databaseFile(url = databaseUrl()) {
  if (!url.startsWith("file:")) throw new Error("Поддържа се само SQLite (file:...).");
  const p = url.slice(5).split("?")[0];
  return path.isAbsolute(p) ? p : path.resolve(ROOT, "prisma", p);
}

export function client(file) {
  return new PrismaClient({ datasourceUrl: `file:${file.replace(/\\/g, "/")}` });
}

export async function integrity(file) {
  const db = client(file);
  try {
    const rows = await db.$queryRawUnsafe("PRAGMA integrity_check");
    const ok = rows.length === 1 && Object.values(rows[0])[0] === "ok";
    const tables = await db.$queryRawUnsafe("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%'");
    const counts = {};
    for (const t of ["User", "Course", "Lesson", "Order", "CourseAccess", "Certificate"]) {
      if (tables.some((x) => x.name === t)) counts[t] = Number((await db.$queryRawUnsafe(`SELECT COUNT(*) AS c FROM "${t}"`))[0].c);
    }
    const migrations = await db.$queryRawUnsafe("SELECT COUNT(*) AS c FROM _prisma_migrations WHERE finished_at IS NOT NULL").catch(() => [{ c: 0 }]);
    return { ok, tables: tables.length, counts, migrations: Number(migrations[0].c) };
  } finally {
    await db.$disconnect();
  }
}

export function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}
