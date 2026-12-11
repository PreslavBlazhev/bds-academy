import "server-only";
import { db } from "@/lib/db";
import { gradeAttempt, shuffle, type SubmittedAnswer } from "@/lib/quiz-grading";
import { recomputeCourseProgress } from "@/services/learning";

/** Въпросите за курсиста — БЕЗ информация кой отговор е верен. */
export async function getQuizForStudent(quizId: string, userId: string) {
  const quiz = await db.quiz.findUnique({
    where: { id: quizId },
    include: {
      course: { select: { id: true, slug: true, title: true } },
      questions: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, type: true, prompt: true, points: true, options: { orderBy: { sortOrder: "asc" }, select: { id: true, label: true } } },
      },
    },
  });
  if (!quiz || !quiz.isPublished) return null;
  const attempts = await db.quizAttempt.findMany({ where: { quizId, userId }, orderBy: { startedAt: "desc" } });
  const open = attempts.find((a) => a.status === "IN_PROGRESS");
  let questions = quiz.questions;
  if (quiz.shuffleQuestions) questions = shuffle(questions, open?.id ?? `${userId}:${quizId}:${attempts.length}`);
  return { quiz: { ...quiz, questions }, attempts, open };
}

export async function startAttempt(quizId: string, userId: string) {
  const quiz = await db.quiz.findUniqueOrThrow({ where: { id: quizId } });
  const open = await db.quizAttempt.findFirst({ where: { quizId, userId, status: "IN_PROGRESS" } });
  if (open) return open;
  const used = await db.quizAttempt.count({ where: { quizId, userId } });
  if (quiz.maxAttempts != null && used >= quiz.maxAttempts) throw new Error("Изчерпахте позволените опити за този тест.");
  return db.quizAttempt.create({ data: { quizId, userId } });
}

export async function submitAttempt(attemptId: string, userId: string, answers: SubmittedAnswer[]) {
  const attempt = await db.quizAttempt.findUnique({
    where: { id: attemptId },
    include: { quiz: { include: { questions: { include: { options: true } }, course: { select: { id: true } } } } },
  });
  if (!attempt || attempt.userId !== userId) throw new Error("Опитът не е намерен.");
  if (attempt.status !== "IN_PROGRESS") throw new Error("Този опит вече е предаден.");
  const quiz = attempt.quiz;
  if (quiz.timeLimitMinutes) {
    const deadline = attempt.startedAt.getTime() + quiz.timeLimitMinutes * 60_000 + 30_000; // 30 сек толеранс
    if (Date.now() > deadline) {
      // Изтекло време: оценяваме само подадените отговори, но опитът се приключва.
    }
  }
  const questionIds = new Set(quiz.questions.map((q) => q.id));
  const clean = answers
    .filter((a) => questionIds.has(a.questionId))
    .map((a) => ({ questionId: a.questionId, optionIds: (a.optionIds ?? []).slice(0, 20), text: a.text?.slice(0, 5000) }));
  const graded = gradeAttempt(
    quiz.questions.map((q) => ({ id: q.id, type: q.type, points: q.points, options: q.options.map((o) => ({ id: o.id, isCorrect: o.isCorrect })) })),
    clean,
    quiz.passingScore,
  );
  await db.$transaction(async (tx) => {
    for (const r of graded.results) {
      const a = clean.find((x) => x.questionId === r.questionId);
      await tx.quizAnswer.upsert({
        where: { attemptId_questionId: { attemptId, questionId: r.questionId } },
        create: {
          attemptId, questionId: r.questionId, selectedOptionIds: JSON.stringify(a?.optionIds ?? []), textAnswer: a?.text ?? null,
          isCorrect: r.isCorrect, pointsAwarded: r.needsReview ? null : r.points,
        },
        update: { selectedOptionIds: JSON.stringify(a?.optionIds ?? []), textAnswer: a?.text ?? null, isCorrect: r.isCorrect, pointsAwarded: r.needsReview ? null : r.points },
      });
    }
    await tx.quizAttempt.update({
      where: { id: attemptId },
      data: {
        status: graded.needsReview ? "NEEDS_REVIEW" : "GRADED",
        submittedAt: new Date(),
        scorePoints: graded.points,
        maxPoints: graded.max,
        scorePercent: graded.percent,
        passed: graded.passed,
      },
    });
  });
  // Ако тестът е обвързан с урок и е преминат, урокът се маркира като завършен.
  if (graded.passed && quiz.lessonId) {
    await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId: quiz.lessonId } },
      create: { userId, lessonId: quiz.lessonId, percent: 100, completedAt: new Date() },
      update: { percent: 100, completedAt: new Date() },
    });
    await recomputeCourseProgress(userId, quiz.course.id, quiz.lessonId);
  }
  return graded;
}

/** Ръчна проверка на свободен текст (преподавател/админ). */
export async function reviewTextAnswer(answerId: string, points: number, comment: string | null) {
  const answer = await db.quizAnswer.findUniqueOrThrow({ where: { id: answerId }, include: { question: true, attempt: { include: { quiz: true, answers: { include: { question: true } } } } } });
  const p = Math.max(0, Math.min(points, answer.question.points));
  await db.quizAnswer.update({ where: { id: answerId }, data: { pointsAwarded: p, isCorrect: p === answer.question.points, reviewerComment: comment } });
  const all = await db.quizAnswer.findMany({ where: { attemptId: answer.attemptId }, include: { question: true } });
  const pending = all.some((a) => a.pointsAwarded == null);
  const total = all.reduce((s, a) => s + (a.pointsAwarded ?? 0), 0);
  const max = all.reduce((s, a) => s + a.question.points, 0);
  const percent = max ? Math.round((total / max) * 100) : 0;
  await db.quizAttempt.update({
    where: { id: answer.attemptId },
    data: { scorePoints: total, scorePercent: percent, status: pending ? "NEEDS_REVIEW" : "GRADED", passed: pending ? null : percent >= answer.attempt.quiz.passingScore },
  });
}

export async function bestQuizResults(userId: string, courseId: string) {
  const quizzes = await db.quiz.findMany({ where: { courseId, isPublished: true }, include: { attempts: { where: { userId }, orderBy: { scorePercent: "desc" } } } });
  return quizzes.map((q) => {
    const best = q.attempts.find((a) => a.status === "GRADED") ?? null;
    return { quiz: q, best, passed: q.attempts.some((a) => a.passed), attemptsUsed: q.attempts.length };
  });
}
