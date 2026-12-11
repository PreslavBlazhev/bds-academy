"use server";

import { db } from "@/lib/db";
import { emailSchema, type FormState } from "@/lib/validation/auth";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/services/auth";
import { getCurrentUser } from "@/lib/auth/current";

export async function subscribeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("consent") !== "on") return { error: "Необходимо е съгласие за получаване на имейли." };
  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const limit = await rateLimit("newsletter", await clientIp(), 5, 3600);
  if (!limit.ok) return { error: "Твърде много опити. Опитайте по-късно." };
  const user = await getCurrentUser();
  const email = parsed.data;
  await db.newsletterSubscription.upsert({
    where: { email },
    create: { email, userId: user?.id, source: "footer", confirmedAt: new Date(), unsubscribeTokenHash: sha256(randomToken(24)) },
    update: { unsubscribedAt: null, confirmedAt: new Date() },
  });
  await db.consentRecord.create({ data: { email, userId: user?.id, type: "MARKETING", granted: true, source: "newsletter" } });
  return { ok: true, message: "Благодарим! Абонирахте се успешно." };
}

const KINDS = ["CONTACT", "BUSINESS", "INSTRUCTOR_APPLICATION", "PROGRAM_APPLICATION", "CAREERS"] as const;

/** Контактна форма и кандидатури. Honeypot поле + ограничение по IP. Не изпраща имейли към трети лица. */
export async function contactAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Благодарим! Съобщението е изпратено." }; // honeypot
  const kind = KINDS.find((k) => k === fd.get("kind")) ?? "CONTACT";
  const s = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const name = s("name", 120);
  const email = emailSchema.safeParse(fd.get("email"));
  const message = s("message", 5000);
  const fe: Record<string, string> = {};
  if (name.length < 2) fe.name = "Въведете име.";
  if (!email.success) fe.email = email.error.issues[0].message;
  if (message.length < 10) fe.message = "Съобщението трябва да е поне 10 символа.";
  if (fd.get("privacy") !== "on") fe.privacy = "Необходимо е да се запознаете с политиката за поверителност.";
  if (Object.keys(fe).length) return { fieldErrors: fe, error: "Проверете маркираните полета." };
  const limit = await rateLimit("contact", await clientIp(), 5, 3600);
  if (!limit.ok) return { error: "Изпратихте много съобщения. Опитайте отново по-късно." };
  const meta: Record<string, string> = {};
  for (const k of ["program", "topic", "experience", "position", "participants"]) { const v = s(k, 300); if (v) meta[k] = v; }
  await db.contactMessage.create({
    data: { kind, name, email: email.data!, phone: s("phone", 40) || null, company: s("company", 160) || null, subject: s("subject", 200) || null, message, meta: Object.keys(meta).length ? JSON.stringify(meta) : null },
  });
  return { ok: true, message: "Благодарим! Получихме съобщението Ви и ще отговорим на посочения имейл." };
}
