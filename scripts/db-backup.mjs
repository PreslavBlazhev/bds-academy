// npm run db:backup [-- --out <папка>]
// Консистентно копие на SQLite базата (VACUUM INTO) + проверка на целостта. Не спира приложението.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { ROOT, client, databaseFile, integrity, stamp } from "./db-lib.mjs";

const outIdx = process.argv.indexOf("--out");
const outDir = path.resolve(ROOT, outIdx > -1 ? process.argv[outIdx + 1] : "backups");
mkdirSync(outDir, { recursive: true });
const src = databaseFile();
const dest = path.join(outDir, `academy-${stamp()}.db`);
const db = client(src);
await db.$executeRawUnsafe(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
await db.$disconnect();
const check = await integrity(dest);
if (!check.ok) {
  console.error("Архивът е създаден, но проверката на целостта НЕ премина:", dest);
  process.exit(1);
}
console.log(`Архив: ${path.relative(ROOT, dest)}`);
console.log(`Таблици: ${check.tables}, миграции: ${check.migrations}, записи: ${JSON.stringify(check.counts)}`);
console.log("Качените файлове (storage/) се архивират отделно — виж docs/BACKUP_RESTORE.md.");
