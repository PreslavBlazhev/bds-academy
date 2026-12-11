import { AdminHeader } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { Card, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { reviewAnswerAction } from "@/features/admin/misc-actions";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Тестове за проверка" };

export default async function Submissions() {
  const user = await requirePermission("submissions.review");
  const answers = await db.quizAnswer.findMany({
    where: { pointsAwarded: null, question: { type: "TEXT" }, attempt: { status: "NEEDS_REVIEW", ...(user.role === "INSTRUCTOR" ? { quiz: { course: { instructors: { some: { userId: user.id } } } } } : {}) } },
    include: { question: true, attempt: { include: { user: { select: { firstName: true, lastName: true } }, quiz: { select: { title: true, course: { select: { title: true } } } } } } },
    orderBy: { attempt: { submittedAt: "asc" } },
    take: 50,
  });
  return (
    <>
      <AdminHeader title="Тестове за проверка" description="Отговори със свободен текст, които изискват оценка." />
      {answers.length === 0 ? <EmptyState title="Няма отговори за проверка">Всички отговори са оценени.</EmptyState> : (
        <div className="space-y-4">
          {answers.map((a) => (
            <Card key={a.id} className="p-5">
              <p className="text-sm text-muted">{a.attempt.quiz.course.title} · {a.attempt.quiz.title} · {a.attempt.user.firstName} {a.attempt.user.lastName} · {a.attempt.submittedAt ? formatDateTime(a.attempt.submittedAt) : ""}</p>
              <p className="mt-2 font-semibold text-ink">{a.question.prompt}</p>
              <blockquote className="mt-2 whitespace-pre-wrap rounded-lg bg-surface p-3 text-[15px] text-body">{a.textAnswer || "(празен отговор)"}</blockquote>
              <form action={reviewAnswerAction} className="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="answerId" value={a.id} />
                <label className="text-sm font-semibold">Точки (0–{a.question.points})<Input name="points" type="number" min={0} max={a.question.points} required className="mt-1 h-9 w-24" /></label>
                <label className="min-w-64 flex-1 text-sm font-semibold">Коментар към курсиста<Textarea name="comment" rows={1} maxLength={1000} className="mt-1" /></label>
                <Button type="submit" size="sm">Оцени</Button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
