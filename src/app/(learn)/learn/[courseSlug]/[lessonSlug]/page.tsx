import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, BarChart3, CheckCircle2, Download, FileText, Lock } from "lucide-react";
import { LearnShell } from "@/components/learn/learn-shell";
import { VideoPlayer } from "@/components/learn/video-player";
import { NotesPanel } from "@/components/learn/notes-panel";
import { Alert, Card } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { getLessonForViewer } from "@/services/learning";
import { outlineForViewer } from "@/services/learn-view";
import { toggleCompleteAction } from "@/features/learning/actions";
import { renderMarkdown } from "@/lib/security/sanitize";
import { formatMoney } from "@/lib/format";

type Props = { params: Promise<{ courseSlug: string; lessonSlug: string }> };

export const metadata: Metadata = { title: "Урок", robots: { index: false } };

function fileSize(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function LessonPage({ params }: Props) {
  const { courseSlug, lessonSlug } = await params;
  const user = await getCurrentUser();
  const res = await getLessonForViewer(user, courseSlug, lessonSlug);
  if (res.status === "not_found") notFound();

  if (res.status === "locked") {
    if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/learn/${courseSlug}/${lessonSlug}`)}`);
    const { sections, percent } = await outlineForViewer(res.outline, user.id, false);
    const price = await db.course.findUnique({ where: { id: res.outline.id }, select: { priceCents: true, isFree: true } });
    return (
      <LearnShell course={res.outline} sections={sections} percent={percent}>
        <div className="mx-auto max-w-xl px-6 py-24 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-tint text-brand"><Lock className="h-6 w-6" aria-hidden /></span>
          <h1 className="mt-5 text-2xl font-bold">Този урок е заключен</h1>
          <p className="mt-2 text-muted">
            {res.accessState === "EXPIRED" ? "Достъпът Ви до курса е изтекъл. Прогресът Ви е запазен." : res.accessState === "REVOKED" ? "Достъпът Ви до курса е прекратен." : "Уроците стават достъпни след записване в курса."}
          </p>
          <LinkButton href={`/courses/${courseSlug}`} size="lg" className="mt-6">
            {price?.isFree ? "Запиши се безплатно" : `Виж курса · ${formatMoney(price?.priceCents ?? 0)}`}
          </LinkButton>
        </div>
      </LearnShell>
    );
  }

  const { outline, lesson, fullAccess, isStaffViewer, lessons } = res;
  const tracking = !!user && fullAccess && !isStaffViewer;
  const { sections, percent, progress } = await outlineForViewer(outline, user?.id ?? null, fullAccess);
  const idx = lessons.findIndex((l) => l.id === lesson.id);
  const accessible = (l: (typeof lessons)[number]) => fullAccess || l.isPreview;
  const prev = lessons.slice(0, idx).reverse().find(accessible);
  const next = lessons.slice(idx + 1).find(accessible);
  const mine = progress.find((p) => p.lessonId === lesson.id);
  const completed = !!mine?.completedAt;
  const quiz = outline.quizzes.find((q) => q.lessonId === lesson.id);
  const notes = tracking ? await db.studentNote.findMany({ where: { userId: user!.id, lessonId: lesson.id }, orderBy: { createdAt: "desc" }, take: 50 }) : [];
  const allDone = percent === 100;
  const sectionTitle = lessons[idx]?.sectionTitle;

  return (
    <LearnShell
      course={outline}
      sections={sections}
      currentLessonId={lesson.id}
      percent={tracking ? percent : null}
      extraNav={
        fullAccess ? (
          <Link href={`/learn/${outline.slug}/results`} className="flex items-center gap-2.5 rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm font-semibold text-navy hover:bg-tint">
            <BarChart3 className="h-4 w-4 text-brand" aria-hidden /> Резултати и сертификат
          </Link>
        ) : null
      }
    >
      {isStaffViewer && <div className="bg-warning-tint px-6 py-2 text-sm font-semibold text-warning">Преглед като администратор — прогресът не се записва.</div>}
      {!fullAccess && lesson.isPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-200 bg-success-tint px-6 py-3 text-sm">
          <span className="font-semibold text-success">Безплатен преглед на урок</span>
          <Link href={`/courses/${outline.slug}`} className="font-semibold text-brand-hover underline">Вижте целия курс</Link>
        </div>
      )}
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        {lesson.videoProvider !== "NONE" && lesson.videoRef && (
          <VideoPlayer
            lessonId={lesson.id}
            provider={lesson.videoProvider as "LOCAL" | "YOUTUBE" | "VIMEO"}
            src={lesson.videoProvider === "LOCAL" ? `/api/media/${lesson.videoRef}` : lesson.videoRef}
            subtitlesSrc={lesson.subtitlesKey ? `/api/media/${lesson.subtitlesKey}` : null}
            startAt={mine?.positionSeconds ?? 0}
            trackProgress={tracking}
            title={lesson.title}
            knownDuration={lesson.durationSeconds}
          />
        )}

        <div className="mt-8 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {sectionTitle && <p className="text-sm font-semibold text-brand">{sectionTitle}</p>}
            <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-navy sm:text-3xl">{lesson.title}</h1>
          </div>
          {tracking && (
            <form action={toggleCompleteAction}>
              <input type="hidden" name="lessonId" value={lesson.id} />
              <input type="hidden" name="completed" value={completed ? "0" : "1"} />
              {!completed && next && <input type="hidden" name="next" value={next.slug} />}
              <Button type="submit" variant={completed ? "outline" : "primary"}>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {completed ? "Завършен · отмени" : "Маркирай като завършен"}
              </Button>
            </form>
          )}
        </div>

        {lesson.summary && <p className="mt-3 text-lg text-body">{lesson.summary}</p>}
        {lesson.content && <div className="prose-bds mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.content) }} />}

        {quiz && (
          <Card className="mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h2 className="text-lg font-bold">{quiz.title}</h2>
              <p className="text-sm text-muted">Необходим резултат: {quiz.passingScore}%{quiz.isRequired ? " · задължителен за завършване" : ""}</p>
            </div>
            {fullAccess ? <LinkButton href={`/learn/${outline.slug}/quiz/${quiz.id}`}>Към теста</LinkButton> : <p className="text-sm text-muted">Достъпен след записване.</p>}
          </Card>
        )}

        {lesson.exercise && (
          <section aria-labelledby="exercise" className="mt-8 rounded-[var(--radius-card)] border border-tint-strong bg-tint/60 p-6">
            <h2 id="exercise" className="text-lg font-bold">Практическа задача</h2>
            <div className="prose-bds mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.exercise) }} />
          </section>
        )}

        {lesson.resources.length > 0 && (
          <section aria-labelledby="resources" className="mt-8">
            <h2 id="resources" className="text-lg font-bold">Материали към урока</h2>
            <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line-strong">
              {lesson.resources.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <FileText className="h-5 w-5 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{r.title}</span>
                    <span className="text-xs text-muted">{r.media.filename} · {fileSize(r.media.sizeBytes)}</span>
                  </span>
                  {fullAccess ? (
                    <a href={`/api/media/${r.media.id}?download=1`} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand-hover hover:bg-tint">
                      <Download className="h-4 w-4" aria-hidden /> Изтегли
                    </a>
                  ) : (
                    <span className="flex items-center gap-1 text-sm text-muted"><Lock className="h-4 w-4" aria-hidden /> След записване</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tracking && allDone && (
          <Alert tone="success" title="Завършихте всички уроци" className="mt-8">
            <Link href={`/learn/${outline.slug}/results`} className="font-semibold underline">Вижте резултатите си</Link>
            {outline.certificateEnabled ? " и вземете сертификата." : "."}
          </Alert>
        )}

        <nav aria-label="Навигация между уроците" className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
          {prev ? (
            <Link href={`/learn/${outline.slug}/${prev.slug}`} className="group flex min-w-0 items-center gap-2 text-[15px] text-body hover:text-ink">
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
              <span className="min-w-0"><span className="block text-xs text-muted">Предишен</span><span className="block truncate font-semibold">{prev.title}</span></span>
            </Link>
          ) : <span />}
          {next ? (
            <Link href={`/learn/${outline.slug}/${next.slug}`} className="flex min-w-0 items-center gap-3 rounded-[var(--radius-control)] border border-brand/40 bg-tint px-4 py-2.5 text-right text-[15px] text-navy transition-colors hover:border-brand hover:bg-white">
              <span className="min-w-0"><span className="block text-xs font-semibold text-brand">Следващ урок</span><span className="block truncate font-semibold">{next.title}</span></span>
              <ArrowRight className="h-4 w-4 shrink-0 text-brand" aria-hidden />
            </Link>
          ) : fullAccess ? (
            <LinkButton href={`/learn/${outline.slug}/results`} variant="outline">Резултати</LinkButton>
          ) : <span />}
        </nav>

        {tracking && <div className="mt-10"><NotesPanel lessonId={lesson.id} notes={notes} /></div>}
      </div>
    </LearnShell>
  );
}
