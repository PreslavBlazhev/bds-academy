import "server-only";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { certificateCode } from "@/lib/security/crypto";
import { formatDate } from "@/lib/format";
import { appUrl, sendTemplateEmail } from "@/lib/email";
import { notify } from "@/services/notifications";
import { bestQuizResults } from "@/services/quizzes";
import { getSettings } from "@/services/settings";

export type Eligibility = {
  eligible: boolean;
  enabled: boolean;
  progress: number;
  minProgress: number;
  score: number | null;
  minScore: number | null;
  quizzesOk: boolean;
  reasons: string[];
};

/** Проверка на условията за сертификат — изцяло на сървъра. */
export async function certificateEligibility(userId: string, courseId: string): Promise<Eligibility> {
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  const progress = (await db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId } } }))?.percent ?? 0;
  const quizResults = await bestQuizResults(userId, courseId);
  const required = quizResults.filter((q) => q.quiz.isRequired);
  const quizzesOk = !course.certRequireQuizzes || required.every((q) => q.passed);
  const graded = quizResults.filter((q) => q.best?.scorePercent != null);
  const score = graded.length ? Math.round(graded.reduce((s, q) => s + (q.best!.scorePercent ?? 0), 0) / graded.length) : null;
  const reasons: string[] = [];
  if (!course.certificateEnabled) reasons.push("Курсът не издава сертификат.");
  if (progress < course.certMinProgress) reasons.push(`Необходим прогрес: ${course.certMinProgress}% (текущ: ${progress}%).`);
  if (!quizzesOk) reasons.push("Необходимо е да преминете задължителните тестове.");
  if (course.certMinScore != null && (score ?? 0) < course.certMinScore) reasons.push(`Необходим среден резултат от тестовете: ${course.certMinScore}%.`);
  return {
    eligible: reasons.length === 0,
    enabled: course.certificateEnabled,
    progress,
    minProgress: course.certMinProgress,
    score,
    minScore: course.certMinScore,
    quizzesOk,
    reasons,
  };
}

/** Издава сертификат само при изпълнени условия. Идемпотентно (един сертификат на курс). */
export async function issueCertificate(userId: string, courseId: string) {
  const existing = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (existing && !existing.revokedAt) return existing;
  const elig = await certificateEligibility(userId, courseId);
  if (!elig.eligible) throw new Error(elig.reasons.join(" "));
  const [user, course] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId } }),
    db.course.findUniqueOrThrow({ where: { id: courseId } }),
  ]);
  if (existing?.revokedAt) {
    throw new Error("Сертификатът за този курс е отменен. Свържете се с нас.");
  }
  let cert = null;
  for (let i = 0; i < 5 && !cert; i++) {
    try {
      cert = await db.certificate.create({
        data: {
          code: certificateCode(),
          userId,
          courseId,
          recipientName: `${user.firstName} ${user.lastName}`.trim(),
          courseTitle: course.title,
          scorePercent: elig.score,
          isDemo: course.isDemo,
        },
      });
    } catch (e) {
      // Колизия на кода (изключително рядко) или вече издаден сертификат при едновременна заявка
      const again = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
      if (again) return again;
      if (i === 4) throw e;
    }
  }
  await notify(userId, { type: "CERTIFICATE_ISSUED", title: `Сертификат за „${course.title}“`, linkUrl: "/dashboard/certificates" });
  await sendTemplateEmail({
    to: user.email,
    template: "certificate_issued",
    dedupeKey: `certificate:${cert!.id}`,
    vars: { firstName: user.firstName, courseTitle: course.title, code: cert!.code, certificateUrl: appUrl(`/api/certificates/${cert!.id}/pdf`) },
  });
  return cert!;
}

async function loadFont(doc: PDFDocument, file: string) {
  const bytes = await readFile(path.join(process.cwd(), "assets", "fonts", file));
  return doc.embedFont(bytes, { subset: true });
}

function centerText(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = rgb(0.06, 0.09, 0.16)) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (page.getWidth() - width) / 2, y, size, font, color });
}

function fitSize(text: string, font: PDFFont, max: number, maxWidth: number) {
  let size = max;
  while (size > 12 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 1;
  return size;
}

/** Генерира PDF (A4 хоризонтално) с кирилски шрифт и QR код за проверка. */
export async function renderCertificatePdf(certId: string): Promise<Uint8Array> {
  const cert = await db.certificate.findUniqueOrThrow({ where: { id: certId } });
  const site = await getSettings("site");
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Сертификат ${cert.code}`);
  doc.setAuthor(site.name);
  doc.setCreator(site.name);
  const regular = await loadFont(doc, "Inter_400Regular.ttf");
  const semibold = await loadFont(doc, "Inter_600SemiBold.ttf");
  const bold = await loadFont(doc, "Inter_700Bold.ttf");

  const page = doc.addPage([841.89, 595.28]);
  const W = page.getWidth();
  const H = page.getHeight();
  const blue = rgb(0.145, 0.388, 0.922);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const border = rgb(0.886, 0.91, 0.94);

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 28, y: 28, width: W - 56, height: H - 56, borderColor: border, borderWidth: 1 });
  page.drawRectangle({ x: 28, y: H - 36, width: W - 56, height: 8, color: blue });

  // Лого: синьо квадратче с „B“ + име
  page.drawRectangle({ x: 64, y: H - 100, width: 30, height: 30, color: blue });
  page.drawText("B", { x: 73, y: H - 92, size: 17, font: bold, color: rgb(1, 1, 1) });
  page.drawText(site.name, { x: 104, y: H - 91, size: 15, font: bold, color: dark });

  if (cert.isDemo) {
    page.drawText("DEMO", { x: W - 150, y: H - 92, size: 22, font: bold, color: rgb(0.86, 0.15, 0.15) });
  }

  centerText(page, "СЕРТИФИКАТ ЗА ЗАВЪРШВАНЕ", H - 175, semibold, 14, blue);
  centerText(page, "Удостоверява, че", H - 215, regular, 13, muted);
  const nameSize = fitSize(cert.recipientName, bold, 36, W - 200);
  centerText(page, cert.recipientName, H - 262, bold, nameSize, dark);
  centerText(page, "успешно завърши онлайн обучението", H - 300, regular, 13, muted);
  const title = `„${cert.courseTitle}“`;
  centerText(page, title, H - 336, semibold, fitSize(title, semibold, 22, W - 200), dark);

  const details = [`Издаден на ${formatDate(cert.issuedAt)}`];
  if (cert.scorePercent != null) details.push(`Резултат от тестовете: ${cert.scorePercent}%`);
  centerText(page, details.join("   ·   "), H - 372, regular, 11, muted);

  // QR код за проверка
  const verifyUrl = appUrl(`/certificates/verify/${cert.code}`);
  const qrPng = await QRCode.toBuffer(verifyUrl, { margin: 1, width: 240, color: { dark: "#0F172A", light: "#FFFFFF" } });
  const qr = await doc.embedPng(qrPng);
  page.drawImage(qr, { x: W - 64 - 96, y: 58, width: 96, height: 96 });
  page.drawText("Проверка на валидността:", { x: 64, y: 118, size: 10, font: semibold, color: dark });
  page.drawText(verifyUrl, { x: 64, y: 102, size: 9, font: regular, color: blue });
  page.drawText(`Код: ${cert.code}`, { x: 64, y: 86, size: 10, font: regular, color: dark });
  page.drawText(
    "Сертификатът удостоверява завършване на онлайн обучение в академията. Не е държавно признат документ за квалификация.",
    { x: 64, y: 60, size: 8, font: regular, color: muted },
  );
  return doc.save();
}

export async function verifyCertificate(code: string) {
  const clean = code.trim().toUpperCase().slice(0, 20);
  if (!/^BDS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(clean)) return null;
  return db.certificate.findUnique({
    where: { code: clean },
    select: { code: true, recipientName: true, courseTitle: true, issuedAt: true, revokedAt: true, scorePercent: true, isDemo: true, course: { select: { slug: true, status: true } } },
  });
}
