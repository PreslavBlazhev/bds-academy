// npm run db:restore -- <архив.db> --yes [--target <файл.db>]
// Възстановява база от архив. СПРЕТЕ приложението преди това.
// Преди замяната текущата база се копира в backups/pre-restore-*.db, за да може промяната да се отмени.
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { ROOT, databaseFile, integrity, stamp } from "./db-lib.mjs";

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--target");
const tIdx = args.indexOf("--target");
const target = tIdx > -1 ? path.resolve(ROOT, args[tIdx + 1]) : databaseFile();
if (!src) {
  console.error("Използване: npm run db:restore -- backups/<файл>.db --yes");
  process.exit(1);
}
const from = path.resolve(ROOT, src);
if (!existsSync(from)) {
  console.error("Архивът не съществува:", from);
  process.exit(1);
}
const check = await integrity(from);
if (!check.ok) {
  console.error("Архивът е повреден — възстановяването е прекратено.");
  process.exit(1);
}
console.log(`Архив: ${path.relative(ROOT, from)} — целостта е наред. Записи: ${JSON.stringify(check.counts)}`);
console.log(`Цел: ${target}`);
if (!args.includes("--yes")) {
  console.log("Нищо не е променено. Добавете --yes, за да потвърдите замяната (спрете приложението преди това).");
  process.exit(0);
}
if (existsSync(target)) {
  const dir = path.join(ROOT, "backups");
  mkdirSync(dir, { recursive: true });
  const safety = path.join(dir, `pre-restore-${stamp()}.db`);
  copyFileSync(target, safety);
  console.log(`Предишната база е запазена в ${path.relative(ROOT, safety)}`);
}
for (const suffix of ["-wal", "-shm", "-journal"]) rmSync(target + suffix, { force: true });
copyFileSync(from, target);
const after = await integrity(target);
console.log(after.ok ? "Възстановяването завърши успешно." : "ВНИМАНИЕ: проверката след възстановяване не премина.");
process.exit(after.ok ? 0 : 1);
