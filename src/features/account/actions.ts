"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertUser } from "@/lib/auth/current";
import { destroyCurrentSession, markReauthenticated, revokeAllSessions } from "@/lib/auth/session";
import { changePasswordSchema, emailSchema, normalizeEmail, zodFieldErrors, type FormState } from "@/lib/validation/auth";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { rateLimit } from "@/lib/security/rate-limit";
import { decrypt, encrypt, sha256 } from "@/lib/security/crypto";
import { generateRecoveryCodes, generateTotpSecret, verifyTotp } from "@/lib/security/totp";
import { appUrl, sendTemplateEmail } from "@/lib/email";
import { createAuthToken } from "@/services/auth";
import { audit, securityEvent } from "@/services/audit";

const nameSchema = z.object({
  firstName: z.string().trim().min(1, "Въведете име.").max(60, "Максимум 60 символа."),
  lastName: z.string().trim().min(1, "Въведете фамилия.").max(60, "Максимум 60 символа."),
});

export async function updateProfileAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const parsed = nameSchema.safeParse({ firstName: fd.get("firstName"), lastName: fd.get("lastName") });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  await db.user.update({ where: { id: user.id }, data: parsed.data });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Профилът е обновен." };
}

/** Проверка на текущата парола с ограничение на опитите (за чувствителни действия). */
async function checkPassword(userId: string, password: string) {
  const rl = await rateLimit("reauth", userId, 10, 15 * 60);
  if (!rl.ok) return "Твърде много опити. Опитайте отново по-късно.";
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(u.passwordHash, password))) return "Грешна парола.";
  return null;
}

export async function changePasswordAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const err = await checkPassword(user.id, parsed.data.currentPassword);
  if (err) return { fieldErrors: { currentPassword: err } };
  if (parsed.data.password.toLowerCase().includes(user.email.split("@")[0].toLowerCase()) && user.email.split("@")[0].length > 3)
    return { fieldErrors: { password: "Паролата не трябва да съдържа имейла Ви." } };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  await revokeAllSessions(user.id, user.sessionId);
  await markReauthenticated(user.sessionId);
  await securityEvent({ userId: user.id, type: "PASSWORD_CHANGED" });
  await sendTemplateEmail({ to: user.email, template: "password_changed", vars: { firstName: user.firstName } });
  return { ok: true, message: "Паролата е сменена. Другите сесии са прекратени." };
}

export async function requestEmailChangeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const email = emailSchema.safeParse(fd.get("newEmail"));
  if (!email.success) return { fieldErrors: { newEmail: email.error.issues[0].message } };
  const next = normalizeEmail(email.data);
  if (next === user.email) return { fieldErrors: { newEmail: "Това е текущият Ви имейл." } };
  const err = await checkPassword(user.id, String(fd.get("password") ?? ""));
  if (err) return { fieldErrors: { password: err } };
  const rl = await rateLimit("email-change", user.id, 5, 60 * 60);
  if (!rl.ok) return { error: "Твърде много заявки. Опитайте по-късно." };
  // Не разкриваме дали имейлът е зает — проверката става при потвърждението.
  const token = await createAuthToken(user.id, "EMAIL_CHANGE", next);
  await db.user.update({ where: { id: user.id }, data: { pendingEmail: next } });
  await sendTemplateEmail({ to: next, template: "email_change", vars: { firstName: user.firstName, link: appUrl(`/verify-email?type=change&token=${token}`) } });
  await securityEvent({ userId: user.id, type: "EMAIL_CHANGE_REQUESTED" });
  return { ok: true, message: `Изпратихме връзка за потвърждение до ${next}.` };
}

export async function resendVerificationAction(): Promise<FormState> {
  const user = await assertUser();
  if (user.emailVerified) return { ok: true, message: "Имейлът вече е потвърден." };
  const rl = await rateLimit("verify-resend", user.id, 3, 60 * 60);
  if (!rl.ok) return { error: "Вече изпратихме няколко писма. Опитайте по-късно." };
  const token = await createAuthToken(user.id, "EMAIL_VERIFY");
  await sendTemplateEmail({ to: user.email, template: "verify_email", vars: { firstName: user.firstName, link: appUrl(`/verify-email?token=${token}`) } });
  return { ok: true, message: "Изпратихме нова връзка за потвърждение." };
}

export async function revokeSessionAction(fd: FormData) {
  const user = await assertUser();
  const id = z.string().max(80).parse(fd.get("sessionId"));
  await db.session.deleteMany({ where: { id, userId: user.id } }); // само собствени сесии
  await securityEvent({ userId: user.id, type: "SESSION_REVOKED" });
  revalidatePath("/dashboard/sessions");
}

export async function revokeOtherSessionsAction() {
  const user = await assertUser();
  await revokeAllSessions(user.id, user.sessionId);
  await securityEvent({ userId: user.id, type: "SESSIONS_REVOKED_OTHERS" });
  revalidatePath("/dashboard/sessions");
}

export async function logoutEverywhereAction() {
  const user = await assertUser();
  await revokeAllSessions(user.id);
  await securityEvent({ userId: user.id, type: "SESSIONS_REVOKED_ALL" });
  await destroyCurrentSession();
  redirect("/login");
}

// ── MFA (TOTP) ──
export async function mfaBeginAction(): Promise<{ secret?: string; error?: string }> {
  const user = await assertUser();
  if (user.mfaEnabled) return { error: "Двуфакторната защита вече е включена." };
  const secret = generateTotpSecret();
  // Пазим неактивиран секрет, докато потребителят не потвърди с код.
  await db.user.update({ where: { id: user.id }, data: { mfaSecret: encrypt(secret), mfaEnabledAt: null } });
  return { secret };
}

export type MfaConfirmState = FormState & { recoveryCodes?: string[] };

export async function mfaConfirmAction(_p: MfaConfirmState, fd: FormData): Promise<MfaConfirmState> {
  const user = await assertUser();
  const rl = await rateLimit("mfa-setup", user.id, 10, 15 * 60);
  if (!rl.ok) return { error: "Твърде много опити. Опитайте по-късно." };
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!u.mfaSecret || u.mfaEnabledAt) return { error: "Започнете настройката отначало." };
  const code = String(fd.get("code") ?? "").replace(/\s/g, "");
  if (!verifyTotp(decrypt(u.mfaSecret), code)) return { fieldErrors: { code: "Невалиден код. Проверете часа на устройството." } };
  const codes = generateRecoveryCodes();
  await db.$transaction([
    db.mfaRecoveryCode.deleteMany({ where: { userId: user.id } }),
    db.mfaRecoveryCode.createMany({ data: codes.map((c) => ({ userId: user.id, codeHash: sha256(c) })) }),
    db.user.update({ where: { id: user.id }, data: { mfaEnabledAt: new Date() } }),
    db.session.update({ where: { id: user.sessionId }, data: { mfaVerified: true, reauthAt: new Date() } }),
  ]);
  await securityEvent({ userId: user.id, type: "MFA_ENABLED" });
  revalidatePath("/dashboard/security");
  return { ok: true, recoveryCodes: codes };
}

export async function mfaDisableAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const err = await checkPassword(user.id, String(fd.get("password") ?? ""));
  if (err) return { fieldErrors: { password: err } };
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!u.mfaSecret || !verifyTotp(decrypt(u.mfaSecret), String(fd.get("code") ?? "").replace(/\s/g, ""))) return { fieldErrors: { code: "Невалиден код." } };
  if (["ADMIN", "OWNER"].includes(user.role) && process.env.NODE_ENV === "production") return { error: "За администраторите двуфакторната защита е задължителна." };
  await db.$transaction([
    db.mfaRecoveryCode.deleteMany({ where: { userId: user.id } }),
    db.user.update({ where: { id: user.id }, data: { mfaSecret: null, mfaEnabledAt: null } }),
  ]);
  await securityEvent({ userId: user.id, type: "MFA_DISABLED" });
  revalidatePath("/dashboard/security");
  return { ok: true, message: "Двуфакторната защита е изключена." };
}

// ── Настройки ──
export async function savePreferencesAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const data = {
    emailNotifications: fd.get("emailNotifications") === "on",
    courseReminders: fd.get("courseReminders") === "on",
    marketingEmails: fd.get("marketingEmails") === "on",
    autoplayNextLesson: fd.get("autoplayNextLesson") === "on",
  };
  await db.userPreference.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  await db.consentRecord.create({ data: { userId: user.id, type: "MARKETING", granted: data.marketingEmails, source: "profile" } }).catch(() => undefined);
  return { ok: true, message: "Настройките са запазени." };
}

export async function requestDeletionAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const err = await checkPassword(user.id, String(fd.get("password") ?? ""));
  if (err) return { fieldErrors: { password: err } };
  const reason = String(fd.get("reason") ?? "").slice(0, 1000);
  await db.contactMessage.create({
    data: { kind: "CONTACT", name: `${user.firstName} ${user.lastName}`, email: user.email, subject: "Заявка за изтриване на профил (GDPR)", message: reason || "Без посочена причина.", meta: JSON.stringify({ type: "DELETION_REQUEST", userId: user.id }) },
  });
  await securityEvent({ userId: user.id, type: "DELETION_REQUESTED" });
  await audit({ actorId: user.id, action: "user.deletion_requested", entityType: "User", entityId: user.id });
  return { ok: true, message: "Заявката е приета. Ще я обработим в срок до 30 дни и ще Ви уведомим по имейл. Данни за покупки се пазят толкова, колкото изисква счетоводното законодателство." };
}

export async function deactivateAccountAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  const err = await checkPassword(user.id, String(fd.get("password") ?? ""));
  if (err) return { fieldErrors: { password: err } };
  if (user.role === "OWNER") {
    const owners = await db.user.count({ where: { role: "OWNER", status: "ACTIVE" } });
    if (owners <= 1) return { error: "Не можете да деактивирате последния собственик." };
  }
  await db.user.update({ where: { id: user.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } });
  await revokeAllSessions(user.id);
  await securityEvent({ userId: user.id, type: "ACCOUNT_DEACTIVATED" });
  await destroyCurrentSession();
  redirect("/?deactivated=1");
}

export async function markNotificationsReadAction(fd: FormData) {
  const user = await assertUser();
  const id = fd.get("id");
  await db.notification.updateMany({ where: { userId: user.id, readAt: null, ...(id ? { id: String(id).slice(0, 40) } : {}) }, data: { readAt: new Date() } });
  revalidatePath("/dashboard", "layout");
}
