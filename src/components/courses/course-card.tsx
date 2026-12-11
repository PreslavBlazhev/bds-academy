import Link from "next/link";
import { Award, Clock, PlayCircle, User } from "lucide-react";
import type { CourseCardData } from "@/services/catalog";
import { DemoBadge } from "@/components/ui/misc";
import { FavoriteButton } from "@/components/courses/favorite-button";
import { formatDuration, formatMoney, LEVEL_LABELS, plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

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
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition-[box-shadow,border-color,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-tint-strong hover:shadow-[var(--shadow-lift)]">
      <div className="relative aspect-[16/9] overflow-hidden bg-tint">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]" />
        ) : (
          <div className="grid h-full place-items-center text-brand">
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
      <div className="flex flex-1 flex-col p-5">
        {course.category && <p className="text-sm font-medium text-brand-hover">{course.category.name}</p>}
        <H className="mt-1.5 text-lg font-bold leading-snug">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {course.title}
          </Link>
        </H>
        <p className="mt-2 line-clamp-2 text-[15px] text-muted">{course.shortDescription}</p>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
          {course.instructor && (
            <li className="flex items-center gap-1.5">
              <User className="h-4 w-4" aria-hidden />
              {course.instructor.name}
            </li>
          )}
          <li>{LEVEL_LABELS[course.level]}</li>
          <li className="flex items-center gap-1.5">
            <PlayCircle className="h-4 w-4" aria-hidden />
            {plural(course.lessonCount, "урок", "урока")}
          </li>
          {course.durationSeconds > 0 && (
            <li className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" aria-hidden />
              {formatDuration(course.durationSeconds)}
            </li>
          )}
          {course.certificateEnabled && (
            <li className="flex items-center gap-1.5">
              <Award className="h-4 w-4" aria-hidden />
              Сертификат
            </li>
          )}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          {owned ? (
            <span className="relative z-10">
              <Link href={`/learn/${course.slug}`} className="text-[15px] font-semibold text-brand-hover hover:underline">
                Продължи обучението →
              </Link>
            </span>
          ) : (
            <p className="tabular">
              {course.priceCents === 0 ? (
                <span className="font-display text-lg font-bold text-success">Безплатно</span>
              ) : (
                <>
                  <span className="font-display text-lg font-bold text-ink">{formatMoney(course.priceCents)}</span>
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
          {!owned && <span className="text-sm font-semibold text-brand-hover" aria-hidden>Подробности →</span>}
        </div>
      </div>
    </article>
  );
}
