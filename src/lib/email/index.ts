import "server-only";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { storageRoot } from "@/lib/storage";
import { DEFAULT_TEMPLATES, fill, renderEmailHtml, renderEmailText } from "@/lib/email/templates";
import { getSettings } from "@/services/settings";

export interface EmailTransport {
  name: string;
  send(msg: { to: string; subject: string; html: string; text: string }): Promise<{ previewKey?: string }>;
}

/** Локално прихващане: нищо не се изпраща; писмото се записва в storage/mail за преглед в админа. */
const captureTransport: EmailTransport = {
  name: "dev-capture",
  async send(msg) {
    const dir = path.join(storageRoot(), "mail");
    await mkdir(dir, { recursive: true });
    const file = `${Date.now()}-${randomUUID()}.html`;
    await writeFile(path.join(dir, file), msg.html, "utf8");
    return { previewKey: file };
  },
};

async function smtpTransport(): Promise<EmailTransport> {
  const e = env();
  if (!e.SMTP_HOST) throw new Error("SMTP не е конфигуриран.");
  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT ?? 587,
    secure: e.SMTP_SECURE === "true",
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined,
  });
  return {
    name: "smtp",
    async send(msg) {
      await transporter.sendMail({ from: e.EMAIL_FROM, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
      return {};
    },
  };
}

async function transport(): Promise<EmailTransport> {
  // В development и test винаги прихващаме, независимо от настройките.
  if (process.env.NODE_ENV !== "production" || env().EMAIL_TRANSPORT === "capture") return captureTransport;
  return smtpTransport();
}

export async function sendTemplateEmail(params: {
  to: string;
  template: string;
  vars: Record<string, string>;
  dedupeKey?: string;
}) {
  const site = await getSettings("site");
  if (params.dedupeKey) {
    const exists = await db.emailLog.findUnique({ where: { dedupeKey: params.dedupeKey } });
    if (exists) return { skipped: true as const };
  }
  const stored = await db.emailTemplate.findUnique({ where: { key: params.template } });
  const def = DEFAULT_TEMPLATES.find((t) => t.key === params.template);
  const tpl = stored ?? def;
  if (!tpl) throw new Error(`Липсва имейл шаблон: ${params.template}`);
  const vars = { siteName: site.name, ...params.vars };
  const subject = fill(tpl.subject, vars);
  const html = renderEmailHtml(subject, tpl.body, vars, site.name);
  const text = renderEmailText(tpl.body, vars);
  const t = await transport();
  try {
    const res = await t.send({ to: params.to, subject, html, text });
    await db.emailLog.create({
      data: {
        templateKey: params.template, toEmail: params.to, subject, dedupeKey: params.dedupeKey,
        transport: t.name, status: t.name === "dev-capture" ? "CAPTURED" : "SENT", previewKey: res.previewKey,
      },
    });
    return { skipped: false as const };
  } catch (error) {
    await db.emailLog.create({
      data: {
        templateKey: params.template, toEmail: params.to, subject, dedupeKey: params.dedupeKey ? `${params.dedupeKey}:failed:${Date.now()}` : undefined,
        transport: t.name, status: "FAILED", error: error instanceof Error ? error.message.slice(0, 300) : "unknown",
      },
    });
    return { skipped: false as const, failed: true as const };
  }
}

export function appUrl(pathname = "/") {
  return new URL(pathname, env().APP_URL).toString();
}
