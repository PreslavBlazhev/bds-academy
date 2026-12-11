// npm run user:owner -- <имейл> "<Име>" "<Фамилия>"
// Създава (или повишава) реален собственик. Генерира еднократна случайна парола и я показва САМО в конзолата.
// Сменете я веднага след първия вход и включете двуфакторна защита.
import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { client, databaseFile } from "./db-lib.mjs";

const [email, firstName = "Собственик", lastName = "Академия"] = process.argv.slice(2);
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Използване: npm run user:owner -- email@domain.bg "Име" "Фамилия"');
  process.exit(1);
}
const db = client(databaseFile());
const normalized = email.trim().toLowerCase();
const existing = await db.user.findUnique({ where: { email: normalized } });
if (existing) {
  await db.user.update({ where: { id: existing.id }, data: { role: "OWNER", status: "ACTIVE" } });
  await db.auditLog.create({ data: { action: "user.promote_owner_cli", entityType: "User", entityId: existing.id, summary: "Повишен до собственик от командния ред" } });
  console.log(`${normalized} вече съществува — ролята е сменена на Собственик. Паролата не е променена.`);
} else {
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 3, parallelism: 1, outputLen: 32 });
  const u = await db.user.create({ data: { email: normalized, firstName, lastName, role: "OWNER", passwordHash, emailVerifiedAt: new Date() } });
  await db.auditLog.create({ data: { action: "user.create_owner_cli", entityType: "User", entityId: u.id, summary: "Създаден собственик от командния ред" } });
  console.log(`Създаден собственик: ${normalized}`);
  console.log(`Временна парола (показва се само сега): ${password}`);
  console.log("Сменете я след първия вход и включете двуфакторна защита (Профил → Сигурност).");
}
await db.$disconnect();
