import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/security/password";
import { rateLimit } from "@/lib/security/rate-limit";
import { appUrl, sendTemplateEmail } from "@/lib/email";
import { securityEvent } from "@/services/audit";
import { getSettings } from "@/services/settings";

export type TokenType = "EMAIL_VERIFY" | "PASSWORD_RESET" | "EMAIL_CHANGE";
const TTL: Record<TokenType, number> = { EMAIL_VERIFY: 24 * 3600_000, PASSWORD_RESET: 3600_000, EMAIL_CHANGE: 24 * 3600_000 };

const MAX_FAILED = 8;
const LOCK_MINUTES = 15;

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local").slice(0, 64);
}

/** Еднократен токен — в базата се пази само хешът. */
export async function createAuthToken(userId: string, type: TokenType, payload?: string) {
  await db.authToken.deleteMany({ where: { userId, type, usedAt: null } }); // само един активен токен от тип
  const token = randomToken(32);
  await db.authToken.create({ data: { userId, type, tokenHash: sha256(token), payload, expiresAt: new Date(Date.now() + TTL[type]) } });
  return token;
}

/** Консумира токен атомарно (повторна употреба е невъзможна). */
export async function consumeAuthToken(token: string, type: TokenType) {
  if (!token || token.length > 100) return null;
  const hash = sha256(token);
  const row = await db.authToken.findUnique({ where: { tokenHash: hash } });
  if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) return null;
  const res = await db.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (res.count !== 1) return null;
  return row;
}

export async function peekAuthToken(token: string, type: TokenType) {
  if (!token || token.length > 100) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

export async function registerUser(input: { firstName: string; lastName: string; email: string; password: string; marketing: boolean }) {
  const privacy = await getSettings("privacy");
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) return { ok: false as const };
  const passwordHash = await hashPassword(input.password);
  const user = await db.user.create({
    data: {
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: "STUDENT", // публичната регистрация ВИНАГИ създава STUDENT
      preference: { create: { marketingEmails: input.marketing } },
      consents: {
        create: [
          { type: "TERMS", granted: true, documentVersion: privacy.termsVersion, source: "registration" },
          { type: "PRIVACY", granted: true, documentVersion: privacy.privacyVersion, source: "registration" },
          { type: "MARKETING", granted: input.marketing, source: "registration", email: input.email },
        ],
      },
    },
  });
  if (input.marketing) {
    await db.newsletterSubscription.upsert({
      where: { email: input.email },
      create: { email: input.email, userId: user.id, source: "registration", confirmedAt: new Date(), unsubscribeTokenHash: sha256(randomToken(24)) },
      update: { userId: user.id, unsubscribedAt: null, confirmedAt: new Date() },
    });
  }
  const token = await createAuthToken(user.id, "EMAIL_VERIFY");
  await sendTemplateEmail({
    to: user.email,
    template: "verify_email",
    vars: { firstName: user.firstName, link: appUrl(`/verify-email?token=${token}`) },
  });
  await sendTemplateEmail({
    to: user.email,
    template: "welcome",
    dedupeKey: `welcome:${user.id}`,
    vars: { firstName: user.firstName, dashboardUrl: appUrl("/dashboard") },
  });
  return { ok: true as const, user };
}

export type LoginResult =
  | { ok: true; userId: string; mfaRequired: boolean }
  | { ok: false; error: string };

export async function authenticate(email: string, password: string): Promise<LoginResult> {
  const ip = await clientIp();
  const ipLimit = await rateLimit("login-ip", ip, 30, 15 * 60);
  const emailLimit = await rateLimit("login-email", email, 10, 15 * 60);
  if (!ipLimit.ok || !emailLimit.ok) {
    await securityEvent({ type: "RATE_LIMITED", emailHash: sha256(email), ipHash: sha256(ip).slice(0, 16), detail: "login" });
    return { ok: false, error: "Твърде много опити за вход. Опитайте отново след няколко минути." };
  }
  const generic = "Невалиден имейл или парола.";
  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    await burnPasswordCheck(password);
    await securityEvent({ type: "LOGIN_FAILED", emailHash: sha256(email), ipHash: sha256(ip).slice(0, 16) });
    return { ok: false, error: generic };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await burnPasswordCheck(password);
    return { ok: false, error: "Профилът е временно заключен след много неуспешни опити. Опитайте отново след 15 минути или възстановете паролата си." };
  }
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failed = user.failedLoginCount + 1;
    const lock = failed >= MAX_FAILED;
    await db.user.update({
      where: { id: user.id },
      data: { failedLoginCount: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
    });
    await securityEvent({ userId: user.id, type: lock ? "LOCKOUT" : "LOGIN_FAILED", ipHash: sha256(ip).slice(0, 16) });
    return { ok: false, error: generic };
  }
  if (user.status === "BLOCKED") return { ok: false, error: "Профилът е блокиран. Свържете се с нас за повече информация." };
  if (user.status === "DEACTIVATED") return { ok: false, error: "Профилът е деактивиран. Свържете се с нас, ако искате да го възстановите." };

  await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await securityEvent({ userId: user.id, type: "LOGIN_SUCCESS", ipHash: sha256(ip).slice(0, 16) });
  return { ok: true, userId: user.id, mfaRequired: !!user.mfaEnabledAt };
}

export async function requestPasswordReset(email: string) {
  const ip = await clientIp();
  const a = await rateLimit("reset-ip", ip, 10, 3600);
  const b = await rateLimit("reset-email", email, 3, 3600);
  if (!a.ok || !b.ok) return; // мълчаливо — отговорът е еднакъв
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.status === "BLOCKED") return;
  const token = await createAuthToken(user.id, "PASSWORD_RESET");
  await sendTemplateEmail({
    to: user.email,
    template: "password_reset",
    vars: { firstName: user.firstName, link: appUrl(`/reset-password?token=${token}`) },
  });
}

export async function resetPassword(token: string, password: string) {
  const row = await consumeAuthToken(token, "PASSWORD_RESET");
  if (!row) return { ok: false as const, error: "Връзката е невалидна или е изтекла. Поискайте нова." };
  const user = await db.user.update({
    where: { id: row.userId },
    data: { passwordHash: await hashPassword(password), failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: undefined },
  });
  // Прекратяване на всички сесии след смяна на паролата
  await db.session.deleteMany({ where: { userId: user.id } });
  await db.authToken.deleteMany({ where: { userId: user.id, type: "PASSWORD_RESET" } });
  await securityEvent({ userId: user.id, type: "PASSWORD_CHANGED", detail: "reset" });
  await sendTemplateEmail({ to: user.email, template: "password_changed", vars: { firstName: user.firstName } });
  return { ok: true as const };
}

export async function verifyEmailToken(token: string) {
  const row = await consumeAuthToken(token, "EMAIL_VERIFY");
  if (!row) return false;
  await db.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } });
  return true;
}

export async function confirmEmailChange(token: string) {
  const row = await consumeAuthToken(token, "EMAIL_CHANGE");
  if (!row?.payload) return { ok: false as const, error: "Връзката е невалидна или е изтекла." };
  const taken = await db.user.findUnique({ where: { email: row.payload } });
  if (taken) return { ok: false as const, error: "Този имейл вече се използва." };
  await db.user.update({ where: { id: row.userId }, data: { email: row.payload, pendingEmail: null, emailVerifiedAt: new Date() } });
  await db.session.deleteMany({ where: { userId: row.userId } });
  await securityEvent({ userId: row.userId, type: "EMAIL_CHANGED" });
  return { ok: true as const };
}
