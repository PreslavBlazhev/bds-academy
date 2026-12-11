import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Award, CheckCircle2, Circle, Download, ExternalLink } from "lucide-react";
import { LearnShell } from "@/components/learn/learn-shell";
import { Alert, Card, ProgressBar } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { canViewCourseContent } from "@/services/access";
import { getCourseOutline } from "@/services/learning";
import { outlineForViewer } from "@/services/learn-view";
import { bestQuizResults } from "@/services/quizzes";
import { certificateEligibility } from "@/services/certificates";
import { claimCertificateAction } from "@/features/learning/actions";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Резултати", robots: { index: false } };

export default async function ResultsPage({ params, searchParams }: { params: Promise<{ courseSlug: string }>; searchParams: Promise<{ issued?: string; error?: string }> }) {
  const { courseSlug } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/learn/${courseSlug}/results`);
  const outline = await getCourseOutline(courseSlug);
  if (!outline) notFound();
  if (!(await canViewCourseContent(user, outline.id))) redirect(`/courses/${courseSlug}`);
  const [{ sections, percent }, quizzes, elig, cert] = await Promise.all([
    outlineForViewer(outline, user.id, true),
    bestQuizResults(user.id, outline.id),
    certificateEligibility(user.id, outline.id),
    db.certificate.findUnique({ where: { userId_courseId: { userId: user.id, courseId: outline.id } } }),
  ]);
  const total = sections.reduce((s, x) => s + x.lessons.length, 0);
  const done = sections.reduce((s, x) => s + x.lessons.filter((l) => l.completed).length, 0);
  return (
    <LearnShell course={outline} sections={sections} percent={percent}>
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-[-0.02em]">Резултати</h1>
        {sp.issued && <Alert tone="success">Сертификатът е издаден.</Alert>}
        {sp.error && <Alert tone="error">{sp.error.slice(0, 300)}</Alert>}

        <Card className="p-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted">Прогрес в курса</p>
              <p className="text-4xl font-extrabold tabular">{percent ?? 0}%</p>
            </div>
            <p className="text-[15px] text-body tabular">{done} от {total} урока</p>
          </div>
          <ProgressBar value={percent ?? 0} className="mt-4" label="Прогрес в курса" />
        </Card>

        {quizzes.length > 0 && (
          <section aria-labelledby="quizzes">
            <h2 id="quizzes" className="text-xl font-bold">Тестове</h2>
            <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line">
              {quizzes.map((q) => (
                <li key={q.quiz.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  {q.passed ? <CheckCircle2 className="h-5 w-5 text-success" aria-hidden /> : <Circle className="h-5 w-5 text-muted" aria-hidden />}
                  <span className="min-w-0 flex-1 font-medium text-ink">{q.quiz.title}</span>
                  <span className="text-sm text-muted tabular">{q.best ? `Най-добър резултат: ${q.best.scorePercent}%` : "Не е решаван"}</span>
                  <LinkButton href={`/learn/${courseSlug}/quiz/${q.quiz.id}`} variant="ghost" size="sm">{q.attemptsUsed ? "Преглед" : "Реши"}</LinkButton>
                </li>
              ))}
            </ul>
          </section>
        )}

        {elig.enabled && (
          <section aria-labelledby="cert" className="rounded-[var(--radius-card)] border border-line p-6">
            <div className="flex gap-4">
              <Award className="h-8 w-8 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0 flex-1">
                <h2 id="cert" className="text-xl font-bold">Сертификат</h2>
                {cert && !cert.revokedAt ? (
                  <>
                    <p className="mt-1 text-[15px] text-body">Издаден на {formatDate(cert.issuedAt)} · код <span className="font-mono font-semibold">{cert.code}</span>{cert.isDemo ? " · DEMO" : ""}</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <LinkButton href={`/api/certificates/${cert.id}/pdf`}><Download className="h-4 w-4" aria-hidden /> Изтегли PDF</LinkButton>
                      <LinkButton href={`/certificates/verify/${cert.code}`} variant="outline"><ExternalLink className="h-4 w-4" aria-hidden /> Публична проверка</LinkButton>
                    </div>
                  </>
                ) : cert?.revokedAt ? (
                  <Alert tone="warning" className="mt-3">Сертификатът е отменен{cert.revokeReason ? `: ${cert.revokeReason}` : "."}</Alert>
                ) : elig.eligible ? (
                  <form action={claimCertificateAction} className="mt-3">
                    <input type="hidden" name="courseId" value={outline.id} />
                    <p className="text-[15px] text-body">Изпълнихте всички условия.</p>
                    <Button type="submit" className="mt-4">Вземи сертификата</Button>
                  </form>
                ) : (
                  <ul className="mt-2 space-y-1 text-[15px] text-body">
                    {elig.reasons.map((r) => <li key={r}>• {r}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </LearnShell>
  );
}
