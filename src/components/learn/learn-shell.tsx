import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, BarChart3, CheckCircle2, FileText, Lock, PlayCircle } from "lucide-react";
import { LogoMark } from "@/components/shared/logo";
import { ProgressBar, DemoBadge } from "@/components/ui/misc";
import { MobileOutline } from "@/components/learn/mobile-outline";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/cn";

export type OutlineLesson = { id: string; slug: string; title: string; durationSeconds: number; isPreview: boolean; type: string; completed: boolean; locked: boolean };
export type OutlineSection = { id: string; title: string; lessons: OutlineLesson[] };

const icons: Record<string, typeof PlayCircle> = { VIDEO: PlayCircle, QUIZ: BarChart3 };

export function LearnShell({ course, sections, currentLessonId, percent, children, extraNav }: { course: { slug: string; title: string; isDemo: boolean }; sections: OutlineSection[]; currentLessonId?: string; percent: number | null; children: ReactNode; extraNav?: ReactNode }) {
  const outline = (
    <nav aria-label="Съдържание на курса" className="space-y-6">
      {sections.map((s, i) => (
        <div key={s.id}>
          <p className="flex items-center gap-2 border-b border-line-strong px-3 pb-2 text-[15px] font-bold text-navy">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-navy text-[11px] font-extrabold text-white tabular" aria-hidden>{i + 1}</span>
            <span className="sr-only">Модул {i + 1}: </span>{s.title}
          </p>
          <ul className="mt-2 space-y-0.5">
            {s.lessons.map((l) => {
              const Icon = l.locked ? Lock : l.completed ? CheckCircle2 : icons[l.type] ?? FileText;
              const current = l.id === currentLessonId;
              const inner = (
                <>
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", l.completed ? "text-success" : current ? "text-brand" : "text-muted")} aria-hidden />
                  <span className="min-w-0 flex-1">{l.title}{l.completed && <span className="sr-only"> (завършен)</span>}{l.locked && <span className="sr-only"> (заключен)</span>}</span>
                  {l.durationSeconds > 0 && <span className={`shrink-0 text-xs tabular ${current ? "text-brand-deep" : "text-muted"}`}>{formatDuration(l.durationSeconds)}</span>}
                </>
              );
              return (
                <li key={l.id}>
                  {l.locked ? (
                    <span className="flex gap-2.5 rounded-md border-l-[3px] border-transparent px-3 py-2 text-sm text-muted">{inner}</span>
                  ) : (
                    <Link href={`/learn/${course.slug}/${l.slug}`} aria-current={current ? "page" : undefined} className={cn("flex gap-2.5 rounded-md border-l-[3px] px-3 py-2 text-sm transition-colors", current ? "border-brand bg-tint font-bold text-navy" : "border-transparent text-body hover:bg-white hover:text-ink")}>
                      {inner}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {extraNav}
    </nav>
  );
  return (
    <div className="min-h-dvh bg-white">
      <header className="on-dark sticky top-0 z-30 border-b border-navy-line bg-navy text-white">
        <div className="flex h-16 items-center gap-4 px-4 lg:px-6">
          <Link href="/dashboard/courses" className="flex items-center gap-2 rounded-lg text-sm font-semibold text-blue-100 hover:text-white" aria-label="Към моите курсове">
            <LogoMark className="h-8 w-8" onDark />
            <ArrowLeft className="hidden h-4 w-4 sm:block" aria-hidden />
            <span className="hidden sm:inline">Моите курсове</span>
          </Link>
          <span className="hidden h-6 w-px bg-white/25 sm:block" />
          <p className="min-w-0 flex-1 truncate font-display font-semibold text-white">{course.title}</p>
          {course.isDemo && <DemoBadge />}
          {percent != null && (
            <div className="hidden w-48 items-center gap-3 md:flex">
              <ProgressBar value={percent} label="Прогрес в курса" className="bg-white/20 [&>div]:bg-[#7fb0ff]" />
              <span className="text-sm font-bold text-white tabular">{percent}%</span>
            </div>
          )}
          <MobileOutline>{outline}</MobileOutline>
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[20rem_1fr]">
        <aside className="hidden border-r border-line-strong bg-surface lg:block">
          <div className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto px-3 py-6">{outline}</div>
        </aside>
        <main id="main" className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
