import Link from "next/link";
import { LineChart } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { Card, EmptyState, ProgressBar } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { myCourses } from "@/services/student";
import { formatDateTime, formatDuration } from "@/lib/format";

export const metadata = { title: "Прогрес" };

export default async function ProgressPage() {
  const user = await requireUser("/dashboard/progress");
  const [courses, attempts, watched, notes] = await Promise.all([
    myCourses(user.id),
    db.quizAttempt.findMany({ where: { userId: user.id, status: { not: "IN_PROGRESS" } }, orderBy: { submittedAt: "desc" }, take: 10, include: { quiz: { select: { title: true, course: { select: { slug: true } } } } } }),
    db.lessonProgress.aggregate({ where: { userId: user.id }, _sum: { watchedSeconds: true }, _count: { completedAt: true } }),
    db.studentNote.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10, include: { lesson: { select: { title: true, slug: true, section: { select: { course: { select: { slug: true, title: true } } } } } } } }),
  ]);
  if (courses.length === 0) return (<><DashHeader title="Прогрес" /><EmptyState icon={LineChart} title="Няма данни за прогрес">Започнете курс, за да следите напредъка си.</EmptyState></>);
  return (
    <>
      <DashHeader title="Прогрес" />
      <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-3">
        <div className="bg-white p-5"><dt className="text-sm text-muted">Завършени уроци</dt><dd className="mt-1 text-2xl font-extrabold tabular">{watched._count.completedAt}</dd></div>
        <div className="bg-white p-5"><dt className="text-sm text-muted">Гледано видео</dt><dd className="mt-1 text-2xl font-extrabold tabular">{formatDuration(watched._sum.watchedSeconds ?? 0) || "0 мин"}</dd></div>
        <div className="bg-white p-5"><dt className="text-sm text-muted">Решени тестове</dt><dd className="mt-1 text-2xl font-extrabold tabular">{attempts.length}</dd></div>
      </dl>
      <section aria-labelledby="by-course" className="mb-10">
        <h2 id="by-course" className="mb-4 text-lg font-bold">По курсове</h2>
        <Card className="divide-y divide-line">
          {courses.map((c) => (
            <div key={c.accessId} className="grid gap-2 p-5 sm:grid-cols-[1fr_14rem] sm:items-center">
              <Link href={`/learn/${c.course.slug}`} className="font-semibold text-ink hover:text-brand-hover">{c.course.title}</Link>
              <div className="flex items-center gap-3"><ProgressBar value={c.percent} label={c.course.title} /><span className="w-10 text-right text-sm font-semibold tabular">{c.percent}%</span></div>
            </div>
          ))}
        </Card>
      </section>
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="tests">
          <h2 id="tests" className="mb-4 text-lg font-bold">Последни тестове</h2>
          <Card className="divide-y divide-line">
            {attempts.length === 0 && <p className="p-5 text-sm text-muted">Още не сте решавали тестове.</p>}
            {attempts.map((a) => (
              <div key={a.id} className="flex justify-between gap-4 p-4 text-[15px]">
                <Link href={`/learn/${a.quiz.course.slug}/quiz/${a.quizId}?attempt=${a.id}`} className="text-ink hover:underline">{a.quiz.title}</Link>
                <span className={a.passed ? "font-semibold text-success tabular" : "text-muted tabular"}>{a.status === "NEEDS_REVIEW" ? "За проверка" : `${a.scorePercent}%`}</span>
              </div>
            ))}
          </Card>
        </section>
        <section aria-labelledby="notes">
          <h2 id="notes" className="mb-4 text-lg font-bold">Последни бележки</h2>
          <Card className="divide-y divide-line">
            {notes.length === 0 && <p className="p-5 text-sm text-muted">Бележките от уроците ще се появят тук.</p>}
            {notes.map((n) => (
              <div key={n.id} className="p-4">
                <p className="line-clamp-2 text-[15px] text-ink">{n.body}</p>
                <p className="mt-1 text-xs text-muted"><Link href={`/learn/${n.lesson.section.course.slug}/${n.lesson.slug}`} className="hover:underline">{n.lesson.title}</Link> · {formatDateTime(n.createdAt)}</p>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </>
  );
}
