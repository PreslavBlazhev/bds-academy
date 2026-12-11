// Безопасна подготовка на локална инсталация (Windows/macOS/Linux).
// - проверява Node.js; - създава .env с уникални тайни (само ако липсва);
// - създава storage папките; - изпълнява миграциите; - seed само при празна база.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const log = (m) => console.log(`• ${m}`);

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) {
  console.error(`✗ Необходим е Node.js 20 или по-нов (открит: ${process.versions.node}).`);
  process.exit(1);
}
if (major % 2 === 1) log(`Внимание: Node.js ${process.versions.node} не е LTS версия. Препоръчва се Node.js 22 LTS.`);

const envPath = path.join(root, ".env");
if (!existsSync(envPath)) {
  const example = readFileSync(path.join(root, ".env.example"), "utf8");
  const env = example
    .replace(/^APP_SECRET=.*$/m, `APP_SECRET=${randomBytes(48).toString("base64")}`)
    .replace(/^APP_ENCRYPTION_KEY=.*$/m, `APP_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}`);
  writeFileSync(envPath, env, { encoding: "utf8", mode: 0o600 });
  log(".env е създаден с уникални локални тайни.");
} else {
  log(".env вече съществува — не е променян.");
}

// зареждане на .env за следващите команди
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
if (process.env.NODE_ENV === "production") {
  console.error("✗ setup:local не се изпълнява с NODE_ENV=production.");
  process.exit(1);
}

const storage = path.resolve(root, process.env.STORAGE_DIR || "./storage");
for (const d of ["private/videos", "private/materials", "private/documents", "private/certificates", "private/subtitles", "public/images", "public/thumbnails", "public/avatars", "public/brand", "mail", "backups"]) {
  mkdirSync(path.join(storage, d), { recursive: true });
}
mkdirSync(path.join(root, "data"), { recursive: true });
log("Storage папките са готови.");

const run = (cmd) => execSync(cmd, { stdio: "inherit", env: process.env });
run("npx prisma migrate deploy");
run("npx prisma generate");

// Seed само ако няма потребители (не презаписва реални данни)
const count = execSync(`node -e "const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.user.count().then(c=>{console.log(c);return p.$disconnect()})"`, { env: process.env }).toString().trim();
if (count === "0") {
  if (!existsSync(path.join(root, "assets/demo/demo-lesson.webm"))) log("Демо видеото липсва — изпълнете `node scripts/generate-demo-video.mjs` по желание.");
  run("npx tsx prisma/seed/index.ts");
} else {
  log(`Базата вече съдържа ${count} потребители — seed е пропуснат.`);
}
console.log("\n✓ Готово. Стартирайте с: npm run dev  (данните за вход са в LOCAL_ACCESS.txt)");
