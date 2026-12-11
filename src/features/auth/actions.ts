"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  zodFieldErrors,
  type FormState,
} from "@/lib/validation/auth";
import { safeReturnTo } from "@/lib/security/redirect";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSession, destroyCurrentSession, markSessionMfaVerified } from "@/lib/auth/session";
import { getSessionState } from "@/lib/auth/current";
import { authenticate, clientIp, registerUser, requestPasswordReset, resetPassword } from "@/services/auth";
import { mergeGuestCart } from "@/services/cart";
import { trackEvent } from "@/services/analytics";
import { decrypt, sha256 } from "@/lib/security/crypto";
import { verifyTotp } from "@/lib/security/totp";
import { securityEvent } from "@/services/audit";
import { readAttribution } from "@/lib/attribution";

function formValues(fd: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));
}

export async function registerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd, ["firstName", "lastName", "email", "returnTo"]);
  const ip = await clientIp();
  const limit = await rateLimit("register-ip", ip, 10, 3600);
  if (!limit.ok) return { error: "Твърде много регистрации от това устройство. Опитайте по-късно.", values };

  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  const res = await registerUser({ firstName: d.firstName, lastName: d.lastName, email: d.email, password: d.password, marketing: d.marketing === "on" });
  if (!res.ok) {
    return {
      error: "Не можахме да създадем профил с този имейл. Ако вече имате профил, влезте или възстановете паролата си.",
      values,
    };
  }
  await createSession(res.user.id, { rememberMe: true, mfaVerified: true });
  await mergeGuestCart(res.user.id);
  const attr = await readAttribution();
  await trackEvent({ type: "REGISTRATION", landingPageId: attr?.lp, utm: attr?.utm });
  redirect(safeReturnTo(d.returnTo, "/dashboard?welcome=1"));
}

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd, ["email", "returnTo"]);
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const d = parsed.data;
  const res = await authenticate(d.email, d.password);
  if (!res.ok) return { error: res.error, values };
  await createSession(res.userId, { rememberMe: d.rememberMe === "on", mfaVerified: !res.mfaRequired });
  const returnTo = safeReturnTo(d.returnTo, "/dashboard");
  if (res.mfaRequired) redirect(`/login/mfa?returnTo=${encodeURIComponent(returnTo)}`);
  await mergeGuestCart(res.userId);
  redirect(returnTo);
}

export async function mfaVerifyAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const state = await getSessionState();
  if (!state.mfaPending || !state.pendingUser) redirect("/login");
  const user = state.pendingUser;
  const limit = await rateLimit("mfa", user.id, 10, 15 * 60);
  if (!limit.ok) return { error: "Твърде много опити. Изчакайте няколко минути." };
  const code = String(fd.get("code") ?? "").trim();
  const returnTo = safeReturnTo(fd.get("returnTo"), "/dashboard");
  const record = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { mfaSecret: true } });
  let ok = false;
  if (/^\d{6}$/.test(code.replace(/\s/g, "")) && record.mfaSecret) {
    ok = verifyTotp(decrypt(record.mfaSecret), code);
  } else if (/^[A-Z2-7]{5}-?[A-Z2-7]{5}$/i.test(code)) {
    const normalized = code.toUpperCase().replace("-", "");
    const codes = await db.mfaRecoveryCode.findMany({ where: { userId: user.id, usedAt: null } });
    const match = codes.find((c) => c.codeHash === sha256(normalized));
    if (match) {
      const used = await db.mfaRecoveryCode.updateMany({ where: { id: match.id, usedAt: null }, data: { usedAt: new Date() } });
      ok = used.count === 1;
      if (ok) await securityEvent({ userId: user.id, type: "MFA_RECOVERY_USED" });
    }
  }
  if (!ok) {
    await securityEvent({ userId: user.id, type: "MFA_FAILED" });
    return { error: "Невалиден код. Опитайте отново." };
  }
  await markSessionMfaVerified(user.sessionId);
  await mergeGuestCart(user.id);
  redirect(returnTo);
}

export async function logoutAction() {
  await destroyCurrentSession();
  redirect("/");
}

export async function forgotPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0].message }, values: { email: String(fd.get("email") ?? "") } };
  await requestPasswordReset(parsed.data);
  // Еднакъв отговор независимо дали имейлът съществува (anti-enumeration)
  return { ok: true, message: "Ако има профил с този имейл, ще получите писмо с връзка за смяна на паролата в рамките на няколко минути." };
}

export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const res = await resetPassword(parsed.data.token, parsed.data.password);
  if (!res.ok) return { error: res.error };
  (await cookies()).delete(process.env.NODE_ENV === "production" ? "__Host-bds_session" : "bds_session");
  redirect("/login?reset=1");
}
