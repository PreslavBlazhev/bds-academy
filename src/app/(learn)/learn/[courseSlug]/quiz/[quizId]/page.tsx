import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { LearnShell } from "@/components/learn/learn-shell";
import { Alert, Card } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { canViewCourseContent } from "@/services/access";
import { getCourseOutline } from "@/services/learning";
import { outlineForViewer } from "@/services/learn-view";
import { getQuizForStudent } from "@/services/quizzes";
import { startQuizAction, submitQuizAction } from "@/features/learning/actions";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Тест", robots: { index: false } };

type Props = { params: Promise<{ courseSlug: string; quizId: string }>; searchParams: Promise<{ attempt?: string; error?: string }> };

const TYPE_HINT = { SINGLE: "Изберете един отговор", MULTIPLE: "Изберете всички верни отговори", TRUE_FALSE: "Вярно или невярно", TEXT: "Свободен отговор — проверява се от преподавател" } as const;

export default async function QuizPage({ params, searchParams }: Props) {
  const { courseSlug, quizId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/learn/${courseSlug}/quiz/${quizId}`);
  const outline = await getCourseOutline(courseSlug);
  if (!outline) notFound();
  if (!(await canViewCourseContent(user, outline.id))) redirect(`/courses/${courseSlug}`);
  const data = await getQuizForStudent(quizId, user.id);
  if (!data || data.quiz.courseId !== outline.id) notFound();
  const { quiz, attempts, open } = data;
  const { sections, percent } = await outlineForViewer(outline, user.id, true);
  const remaining = quiz.maxAttempts != null ? Math.max(0, quiz.maxAttempts - attempts.length) : null;
  const passedEver = attempts.some((a) => a.passed);

  // Резултат от конкретен опит (само собствен)
  const shown = sp.attempt
    ? await db.quizAttempt.findFirst({
        where: { id: sp.attempt, userId: user.id, quizId },
        include: { answers: { include: { question: { include: { options: { orderBy: { sortOrder: "asc" } } } } } } },
      })
    : null;
  const reveal = shown && (quiz.showAnswers === "AFTER_SUBMIT" || (quiz.showAnswers === "AFTER_PASS" && shown.passed));

  return (
    <LearnShell course={outline} sections={sections} currentLessonId={quiz.lessonId ?? undefined} percent={percent}>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="text-sm text-muted"><Link href={`/learn/${courseSlug}`} className="hover:underline">{outline.title}</Link></p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.02em]">{quiz.title}</h1>
        {quiz.description && <p className="mt-2 text-body">{quiz.description}</p>}
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div><dt className="inline text-muted">Въпроси: </dt><dd className="inline font-semibold">{quiz.questions.length}</dd></div>
          <div><dt className="inline text-muted">Необходим резултат: </dt><dd className="inline font-semibold">{quiz.passingScore}%</dd></div>
          <div><dt className="inline text-muted">Опити: </dt><dd className="inline font-semibold">{attempts.length}{quiz.maxAttempts != null ? ` от ${quiz.maxAttempts}` : ""}</dd></div>
          {quiz.timeLimitMinutes && <div><dt className="inline text-muted">Време: </dt><dd className="inline font-semibold">{quiz.timeLimitMinutes} мин</dd></div>}
        </dl>
        {sp.error && <Alert tone="error" className="mt-6">{sp.error.slice(0, 200)}</Alert>}

        {shown && shown.status !== "IN_PROGRESS" && (
          <Card className="mt-8 p-6">
            <div className="flex items-center gap-4">
              {shown.passed ? <CheckCircle2 className="h-10 w-10 text-success" aria-hidden /> : shown.status === "NEEDS_REVIEW" ? null : <XCircle className="h-10 w-10 text-danger" aria-hidden />}
              <div>
                <p className="text-2xl font-extrabold tabular">{shown.scorePercent ?? 0}%</p>
                <p className="text-[15px] text-body">
                  {shown.status === "NEEDS_REVIEW" ? "Част от отговорите очакват проверка от преподавател." : shown.passed ? "Успешно преминат тест." : `Не достигнахте ${quiz.passingScore}%.`}
                </p>
              </div>
            </div>
            {reveal && (
              <ol className="mt-6 space-y-4 border-t border-line pt-6">
                {shown.answers.map((a, i) => {
                  const selected: string[] = JSON.parse(a.selectedOptionIds || "[]");
                  return (
                    <li key={a.id}>
                      <p className="font-semibold text-ink">{i + 1}. {a.question.prompt}</p>
                      {a.question.type === "TEXT" ? (
                        <p className="mt-1 text-[15px] text-body">Вашият отговор: {a.textAnswer || "—"}{a.reviewerComment ? ` · Коментар: ${a.reviewerComment}` : ""}</p>
                      ) : (
                        <ul className="mt-2 space-y-1 text-[15px]">
                          {a.question.options.map((o) => (
                            <li key={o.id} className={o.isCorrect ? "font-semibold text-success" : selected.includes(o.id) ? "text-danger line-through" : "text-body"}>
                              {o.isCorrect ? "✓ " : selected.includes(o.id) ? "✗ " : "· "}{o.label}
                              {selected.includes(o.id) && <span className="sr-only"> (Вашият избор)</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {a.question.explanation && <p className="mt-1 text-sm text-muted">{a.question.explanation}</p>}
                    </li>
                  );
                })}
              </ol>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href={`/learn/${courseSlug}/results`}>Към резултатите</LinkButton>
              <LinkButton href={`/learn/${courseSlug}`} variant="outline">Продължи с уроците</LinkButton>
            </div>
          </Card>
        )}

        {open ? (
          <form action={submitQuizAction} className="mt-8 space-y-6">
            <input type="hidden" name="attemptId" value={open.id} />
            {quiz.questions.map((q, i) => (
              <fieldset key={q.id} className="rounded-[var(--radius-card)] border border-line p-6">
                <legend className="sr-only">Въпрос {i + 1}</legend>
                <p className="font-semibold text-ink"><span className="text-muted">{i + 1}.</span> {q.prompt}</p>
                <p className="mt-1 text-sm text-muted">{TYPE_HINT[q.type]} · {q.points} {q.points === 1 ? "точка" : "точки"}</p>
                {q.type === "TEXT" ? (
                  <Textarea name={`q_${q.id}`} rows={4} maxLength={5000} className="mt-4" aria-label={`Отговор на въпрос ${i + 1}`} />
                ) : (
                  <div className="mt-4 space-y-2">
                    {q.options.map((o) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line px-4 py-3 text-[15px] hover:bg-surface has-[:checked]:border-brand has-[:checked]:bg-tint">
                        <input type={q.type === "MULTIPLE" ? "checkbox" : "radio"} name={`q_${q.id}`} value={o.id} className="h-4 w-4 accent-[var(--color-brand)]" />
                        {o.label}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            ))}
            <Button type="submit" size="lg">Предай теста</Button>
          </form>
        ) : (
          !shown && (
            <Card className="mt-8 p-6">
              {attempts.length > 0 && (
                <ul className="mb-6 space-y-2 text-[15px]">
                  {attempts.map((a) => (
                    <li key={a.id} className="flex justify-between gap-4">
                      <Link href={`?attempt=${a.id}`} className="text-brand-hover hover:underline">{formatDateTime(a.startedAt)}</Link>
                      <span className="tabular">{a.status === "NEEDS_REVIEW" ? "Очаква проверка" : `${a.scorePercent ?? 0}% · ${a.passed ? "успешен" : "неуспешен"}`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {remaining === 0 ? (
                <Alert tone="info">Използвахте всички опити.{passedEver ? " Тестът е преминат." : " Свържете се с преподавателя."}</Alert>
              ) : (
                <form action={startQuizAction}>
                  <input type="hidden" name="quizId" value={quiz.id} />
                  <Button type="submit" size="lg">{attempts.length ? "Нов опит" : "Започни теста"}</Button>
                  {remaining != null && <p className="mt-2 text-sm text-muted">Оставащи опити: {remaining}</p>}
                </form>
              )}
            </Card>
          )
        )}
      </div>
    </LearnShell>
  );
}
