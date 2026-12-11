"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/current";
import { audit } from "@/services/audit";
import { reviewTextAnswer } from "@/services/quizzes";
import { sendTemplateEmail } from "@/lib/email";
import { notify } from "@/services/notifications";

const id = z.string().min(5).max(40);

export async function revokeCertificateAction(fd: FormData) {
  const actor = await assertPermission("certificates.manage");
  const certId = id.parse(fd.get("certId"));
  const op = z.enum(["revoke", "restore"]).parse(fd.get("op"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300) || null;
  await db.certificate.update({ where: { id: certId }, data: op === "revoke" ? { revokedAt: new Date(), revokeReason: reason } : { revokedAt: null, revokeReason: null } });
  await audit({ actorId: actor.id, action: `certificate.${op}`, entityType: "Certificate", entityId: certId, summary: reason ?? undefined });
  revalidatePath("/admin/certificates");
}

export async function reviewAnswerAction(fd: FormData) {
  const actor = await assertPermission("submissions.review");
  const answerId = id.parse(fd.get("answerId"));
  const answer = await db.quizAnswer.findUniqueOrThrow({ where: { id: answerId }, include: { question: true, attempt: { include: { quiz: { include: { course: { include: { instructors: true } } } } } } } });
  // Преподавателите проверяват само отговори от възложените им курсове
  if (actor.role === "INSTRUCTOR" && !answer.attempt.quiz.course.instructors.some((i) => i.userId === actor.id)) redirect("/admin/forbidden");
  const points = Math.max(0, Math.min(answer.question.points, Math.round(Number(fd.get("points")) || 0)));
  await reviewTextAnswer(answerId, points, String(fd.get("comment") ?? "").slice(0, 1000) || null);
  await notify(answer.attempt.userId, { type: "QUIZ_REVIEWED", title: `Проверен отговор в „${answer.attempt.quiz.title}“`, linkUrl: `/learn/${answer.attempt.quiz.course.slug}/quiz/${answer.attempt.quizId}?attempt=${answer.attemptId}` });
  await audit({ actorId: actor.id, action: "quiz.review", entityType: "QuizAnswer", entityId: answerId, summary: `${points} т.` });
  revalidatePath("/admin/submissions");
}

export async function messageAction(fd: FormData) {
  const actor = await assertPermission("messages.manage");
  const msgId = id.parse(fd.get("messageId"));
  const op = z.enum(["read", "archive", "reply", "reopen"]).parse(fd.get("op"));
  const msg = await db.contactMessage.findUniqueOrThrow({ where: { id: msgId } });
  if (op === "reply") {
    const reply = String(fd.get("reply") ?? "").trim().slice(0, 5000);
    if (!reply) redirect(`/admin/messages?open=${msgId}&error=${encodeURIComponent("Въведете отговор.")}`);
    await sendTemplateEmail({ to: msg.email, template: "inquiry_reply", vars: { name: msg.name, subject: msg.subject ?? "Вашето запитване", reply } });
    await db.contactMessage.update({ where: { id: msgId }, data: { status: "ANSWERED", reply, repliedAt: new Date() } });
  } else {
    await db.contactMessage.update({ where: { id: msgId }, data: { status: op === "read" ? "READ" : op === "archive" ? "ARCHIVED" : "NEW" } });
  }
  await audit({ actorId: actor.id, action: `message.${op}`, entityType: "ContactMessage", entityId: msgId });
  revalidatePath("/admin/messages");
}

export async function unsubscribeAction(fd: FormData) {
  const actor = await assertPermission("marketing.manage");
  const subId = id.parse(fd.get("subId"));
  await db.newsletterSubscription.update({ where: { id: subId }, data: { unsubscribedAt: new Date() } });
  await audit({ actorId: actor.id, action: "newsletter.unsubscribe", entityType: "NewsletterSubscription", entityId: subId });
  revalidatePath("/admin/newsletter");
}
