import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { authenticate, registerUser } from "@/services/auth";
import { saveLessonProgress, setLessonCompletion } from "@/services/learning";
import { certificateEligibility, issueCertificate, verifyCertificate } from "@/services/certificates";
import { makeCourse, makeUser, uid } from "../helpers";

describe("регистрация и вход", () => {
  it("регистрацията винаги създава курсист и хешира паролата", async () => {
    const email = `reg-${uid()}@example.test`;
    const res = await registerUser({ firstName: "Иван", lastName: "Иванов", email, password: "Силна-Парола-123", marketing: false });
    expect(res.ok).toBe(true);
    const u = await db.user.findUniqueOrThrow({ where: { email } });
    expect(u.role).toBe("STUDENT");
    expect(u.passwordHash).toMatch(/^\$argon2id\$/);
    expect(u.passwordHash).not.toContain("Силна");
    expect((await registerUser({ firstName: "А", lastName: "Б", email, password: "Друга-Парола-123", marketing: false })).ok).toBe(false);
  });

  it("вход: правилна/грешна парола, еднакво съобщение за непознат имейл", async () => {
    const email = `login-${uid()}@example.test`;
    await registerUser({ firstName: "Мария", lastName: "Петрова", email, password: "Вярна-Парола-123", marketing: false });
    expect((await authenticate(email, "Вярна-Парола-123")).ok).toBe(true);
    const wrong = await authenticate(email, "грешна");
    const unknown = await authenticate(`nobody-${uid()}@example.test`, "грешна");
    expect(wrong.ok).toBe(false);
    expect(unknown.ok).toBe(false);
    if (!wrong.ok && !unknown.ok) expect(wrong.error).toBe(unknown.error);
  });

  it("заключва профила след много грешни опити", async () => {
    const email = `lock-${uid()}@example.test`;
    await registerUser({ firstName: "Тест", lastName: "Заключване", email, password: "Вярна-Парола-123", marketing: false });
    for (let i = 0; i < 8; i++) await authenticate(email, "грешна");
    const r = await authenticate(email, "Вярна-Парола-123");
    expect(r.ok).toBe(false);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).lockedUntil).not.toBeNull();
  });

  it("блокиран профил не може да влезе", async () => {
    const email = `blocked-${uid()}@example.test`;
    await registerUser({ firstName: "Б", lastName: "Л", email, password: "Вярна-Парола-123", marketing: false });
    await db.user.update({ where: { email }, data: { status: "BLOCKED" } });
    expect((await authenticate(email, "Вярна-Парола-123")).ok).toBe(false);
  });
});

describe("прогрес и сертификат", () => {
  it("прогресът се изчислява от завършените уроци и не надвишава 100%", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    const [l1, l2] = course.sections[0].lessons;
    let p = await setLessonCompletion(user.id, l1.id, true);
    expect(p.percent).toBe(50);
    p = await saveLessonProgress(user.id, l2.id, { positionSeconds: 999999, watchedDelta: 999999 });
    expect(p.percent).toBeLessThanOrEqual(100);
    p = await setLessonCompletion(user.id, l2.id, true);
    expect(p.percent).toBe(100);
  });

  it("сертификат само при изпълнени условия; проверка по код; отмяна", async () => {
    const user = await makeUser();
    const course = await makeCourse({ certificateEnabled: true, certMinProgress: 100 });
    const [l1, l2] = course.sections[0].lessons;
    await setLessonCompletion(user.id, l1.id, true);
    expect((await certificateEligibility(user.id, course.id)).eligible).toBe(false);
    await expect(issueCertificate(user.id, course.id)).rejects.toThrow();
    await setLessonCompletion(user.id, l2.id, true);
    const cert = await issueCertificate(user.id, course.id);
    expect(cert.code).toMatch(/^BDS-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect((await issueCertificate(user.id, course.id)).id).toBe(cert.id);
    expect((await verifyCertificate(cert.code.toLowerCase()))?.recipientName).toBeTruthy();
    expect(await verifyCertificate("BDS-0000-0000")).toBeNull();
    expect(await verifyCertificate("'; DROP TABLE")).toBeNull();
    await db.certificate.update({ where: { id: cert.id }, data: { revokedAt: new Date() } });
    expect((await verifyCertificate(cert.code))?.revokedAt).not.toBeNull();
  });
});

describe("запазване и архив", () => {
  it("данните се пазят между връзките; архив и възстановяване в изолирана папка", async () => {
    const course = await makeCourse({ title: "Курс за архив" });
    const dir = path.resolve(".test-data/backup-test");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const env = { ...process.env };
    execFileSync(process.execPath, ["scripts/db-backup.mjs", "--out", dir], { env, stdio: "pipe" });
    const file = path.join(dir, readdirSync(dir)[0]);
    expect(existsSync(file)).toBe(true);
    const verify = execFileSync(process.execPath, ["scripts/db-verify.mjs", file], { env, stdio: "pipe" }).toString();
    expect(verify).toContain("ЦЕЛОСТТА Е НАРЕД");
    // Възстановяване в ОТДЕЛЕН файл (не в тестовата база, още по-малко в основната)
    const target = path.join(dir, "restored.db");
    execFileSync(process.execPath, ["scripts/db-restore.mjs", file, "--target", target, "--yes"], { env, stdio: "pipe" });
    const { PrismaClient } = await import("@prisma/client");
    const restored = new PrismaClient({ datasourceUrl: `file:${target.replace(/\\/g, "/")}` });
    expect((await restored.course.findUnique({ where: { id: course.id } }))?.title).toBe("Курс за архив");
    await restored.$disconnect();
  });
});
