// npm run db:verify [-- <файл.db>]  — проверка на целостта на базата или на архив.
import path from "node:path";
import { ROOT, databaseFile, integrity } from "./db-lib.mjs";

const file = process.argv[2] ? path.resolve(ROOT, process.argv[2]) : databaseFile();
const r = await integrity(file);
console.log(`${path.relative(ROOT, file)}: ${r.ok ? "ЦЕЛОСТТА Е НАРЕД" : "ГРЕШКА В ЦЕЛОСТТА"}`);
console.log(`Таблици: ${r.tables}, миграции: ${r.migrations}, записи: ${JSON.stringify(r.counts)}`);
process.exit(r.ok ? 0 : 1);
