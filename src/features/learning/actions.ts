"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertUser, requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { canViewCourseContent } from "@/services/access";
import { setLessonCompletion } from "@/services/learning";
import { startAttempt, submitAttempt } from "@/services/quizzes";
import { issueCertificate } from "@/services/certificates";
import type { SubmittedAnswer } from "@/lib/quiz-grading";

async function lessonWithAccess(lessonId: string) {
  const user = await assertUser();
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { section: { select: { course: { select: { id: true, slug: true } } } } } });
  if (!lesson) throw new Error("Урокът не е намерен.");
  const access = await db.courseAccess.findUnique({ where: { userId_courseId: { userId: user.id, courseId: lesson.section.course.id } } });
  if (!access || !(await canViewCourseContent(user, lesson.section.course.id))) throw new Error("Нямате достъп до този урок.");
  return { user, lesson, course: lesson.section.course };
}

export async function toggleCompleteAction(fd: FormData) {
  const lessonId = z.string().max(40).parse(fd.get("lessonId"));
  const completed = fd.get("completed") === "1";
  const { user, lesson, course } = await lessonWithAccess(lessonId);
  await setLessonCompletion(user.id, lesson.id, completed);
  const next = String(fd.get("next") ?? "");
  if (completed && /^[a-z0-9-]{1,120}$/.test(next)) redirect(`/learn/${course.slug}/${next}`);
  revalidatePath(`/learn/${course.slug}`, "layout");
}

const noteSchema = z.object({ lessonId: z.string().max(40), body: z.string().trim().min(1, "Бележката е празна.").max(5000, "Бележката е твърде дълга."), timestampSeconds: z.coerce.number().int().min(0).max(86400).optional() });

export type NoteState = { error?: string; ok?: boolean };
export async function addNoteAction(_prev: NoteState, fd: FormData): Promise<NoteState> {
  const parsed = noteSchema.safeParse({ lessonId: fd.get("lessonId"), body: fd.get("body"), timestampSeconds: fd.get("timestampSeconds") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const { user, course } = await lessonWithAccess(parsed.data.lessonId);
    const count = await db.studentNote.count({ where: { userId: user.id } });
    if (count >= 2000) return { error: "Достигнахте лимита на бележки." };
    await db.studentNote.create({ data: { userId: user.id, lessonId: parsed.data.lessonId, body: parsed.data.body, timestampSeconds: parsed.data.timestampSeconds ?? null } });
    revalidatePath(`/learn/${course.slug}`, "layout");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Грешка." };
  }
}

export async function deleteNoteAction(fd: FormData) {
  const user = await assertUser();
  const id = z.string().max(40).parse(fd.get("noteId"));
  await db.studentNote.deleteMany({ where: { id, userId: user.id } }); // само собствени бележки
  revalidatePath("/learn", "layout");
  revalidatePath("/dashboard/progress");
}

export async function startQuizAction(fd: FormData) {
  const user = await requireUser();
  const quizId = z.string().max(40).parse(fd.get("quizId"));
  const quiz = await db.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { id: true, slug: true } } } });
  if (!quiz || !quiz.isPublished) redirect("/dashboard/courses");
  if (!(await canViewCourseContent(user, quiz.course.id))) redirect(`/courses/${quiz.course.slug}`);
  try {
    await startAttempt(quizId, user.id);
  } catch (e) {
    redirect(`/learn/${quiz.course.slug}/quiz/${quizId}?error=${encodeURIComponent(e instanceof Error ? e.message : "Грешка")}`);
  }
  redirect(`/learn/${quiz.course.slug}/quiz/${quizId}`);
}

export async function submitQuizAction(fd: FormData) {
  const user = await requireUser();
  const attemptId = z.string().max(40).parse(fd.get("attemptId"));
  const attempt = await db.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: { include: { questions: { select: { id: true, type: true } }, course: { select: { id: true, slug: true } } } } } });
  if (!attempt || attempt.userId !== user.id) redirect("/dashboard/courses");
  if (!(await canViewCourseContent(user, attempt.quiz.course.id))) redirect(`/courses/${attempt.quiz.course.slug}`);
  const answers: SubmittedAnswer[] = attempt.quiz.questions.map((q) =>
    q.type === "TEXT" ? { questionId: q.id, text: String(fd.get(`q_${q.id}`) ?? "") } : { questionId: q.id, optionIds: fd.getAll(`q_${q.id}`).map(String) },
  );
  try {
    await submitAttempt(attemptId, user.id, answers);
  } catch (e) {
    redirect(`/learn/${attempt.quiz.course.slug}/quiz/${attempt.quizId}?error=${encodeURIComponent(e instanceof Error ? e.message : "Грешка")}`);
  }
  redirect(`/learn/${attempt.quiz.course.slug}/quiz/${attempt.quizId}?attempt=${attemptId}`);
}

export async function claimCertificateAction(fd: FormData) {
  const user = await requireUser();
  const courseId = z.string().max(40).parse(fd.get("courseId"));
  const course = await db.course.findUnique({ where: { id: courseId }, select: { slug: true } });
  if (!course) redirect("/dashboard/certificates");
  const res = await issueCertificate(user.id, courseId).catch((e: Error) => ({ error: e.message }));
  if ("error" in res) redirect(`/learn/${course.slug}/results?error=${encodeURIComponent(String(res.error))}`);
  redirect(`/learn/${course.slug}/results?issued=1`);
}
