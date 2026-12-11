import "server-only";
import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";

export const BACKUP_DIR = path.resolve(process.cwd(), "backups");

/** Онлайн копие на SQLite базата чрез VACUUM INTO (консистентно, без спиране на приложението). */
export async function createDbBackup(label = "manual") {
  await mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const safeLabel = label.replace(/[^a-z0-9-]/gi, "").slice(0, 20) || "manual";
  const file = path.join(BACKUP_DIR, `academy-${stamp}-${safeLabel}.db`);
  await db.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return file;
}

export async function listBackups() {
  const files = await readdir(BACKUP_DIR).catch(() => [] as string[]);
  const rows = await Promise.all(files.filter((f) => f.endsWith(".db")).map(async (f) => ({ name: f, ...(await stat(path.join(BACKUP_DIR, f))) })));
  return rows.sort((a, b) => +b.mtime - +a.mtime).map((r) => ({ name: r.name, size: r.size, date: r.mtime }));
}
