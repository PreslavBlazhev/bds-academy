import Link from "next/link";
import { Award, BarChart3, Clock, PlayCircle, User } from "lucide-react";
import type { CourseCardData } from "@/services/catalog";
import { DemoBadge } from "@/components/ui/misc";
import { FavoriteButton } from "@/components/courses/favorite-button";
import { formatDuration, formatMoney, LEVEL_LABELS, plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { accentClass } from "@/lib/accent";
import { cn } from "@/lib/cn";

export function CourseCard({
  course,
  owned,
  favorite,
  showFavorite = true,
  headingLevel = "h3",
}: {
  course: CourseCardData;
  owned?: boolean;
  favorite?: boolean;
  showFavorite?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const H = headingLevel;
  const img = mediaUrl(course.imageKey);
  return (
    <article
      className={cn(
        accentClass(course.category),
        "group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line-strong/80 border-t-[3px] border-t-[var(--accent)] bg-white shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]",
      )}
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-[var(--accent-tint)]">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]" />
        ) : (
          <div className="grid h-full place-items-center text-[var(--accent)]">
            <PlayCircle className="h-10 w-10" aria-hidden />
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">{course.isDemo && <DemoBadge />}</div>
        {showFavorite && (
          <div className="absolute right-3 top-3 z-10">
            <FavoriteButton courseId={course.id} initial={!!favorite} compact />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
        {course.category && (
          <p className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
            <span aria-hidden className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            {course.category.name}
          </p>
        )}
        <H className="mt-2 text-[1.1875rem] font-extrabold leading-snug text-navy [overflow-wrap:anywhere]">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-focus-within:underline">
            {course.title}
          </Link>
        </H>
        <ul className="mt-3 flex flex-wrap gap-1.5 text-[13px] font-medium text-body" aria-label="Детайли за курса">
          <li className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 ring-1 ring-line ring-inset">
            <BarChart3 className="h-3.5 w-3.5 text-muted" aria-hidden />
            {LEVEL_LABELS[course.level]}
          </li>
          {course.durationSeconds > 0 && (
            <li className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 ring-1 ring-line ring-inset">
              <Clock className="h-3.5 w-3.5 text-muted" aria-hidden />
              {formatDuration(course.durationSeconds)}
            </li>
          )}
          <li className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 ring-1 ring-line ring-inset">
            <PlayCircle className="h-3.5 w-3.5 text-muted" aria-hidden />
            {plural(course.lessonCount, "урок", "урока")}
          </li>
          {course.certificateEnabled && (
            <li className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 ring-1 ring-line ring-inset">
              <Award className="h-3.5 w-3.5 text-muted" aria-hidden />
              Сертификат
            </li>
          )}
        </ul>
        <p className="mt-3 line-clamp-2 text-[15px] text-muted">{course.shortDescription}</p>
        {course.instructor && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <User className="h-4 w-4" aria-hidden />
            {course.instructor.name}
          </p>
        )}
        <div className="mt-auto pt-4">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-4">
            {owned ? (
              <span className="relative z-10">
                <Link href={`/learn/${course.slug}`} className="text-[15px] font-bold text-brand-hover hover:underline">
                  Продължи обучението →
                </Link>
              </span>
            ) : (
              <p className="tabular leading-tight">
                {course.priceCents === 0 ? (
                  <span className="font-display text-xl font-extrabold text-success">Безплатно</span>
                ) : (
                  <>
                    <span className="font-display text-xl font-extrabold text-ink">{formatMoney(course.priceCents)}</span>
                    {course.onSale && (
                      <span className="ml-2 text-sm text-muted line-through">
                        <span className="sr-only">Стара цена: </span>
                        {formatMoney(course.basePriceCents)}
                      </span>
                    )}
                  </>
                )}
              </p>
            )}
            {!owned && (
              <span className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[9px] bg-tint px-3 text-sm font-bold text-brand-hover transition-colors group-hover:bg-brand group-hover:text-white" aria-hidden>
                Подробности →
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
