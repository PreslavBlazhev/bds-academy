import Link from "next/link";
import { DemoBadge, ProgressBar } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { mediaUrl } from "@/lib/media";
import { PlayCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { MyCourse } from "@/services/student";

export function MyCourseCard({ c, featured }: { c: MyCourse; featured?: boolean }) {
  const img = mediaUrl(c.course.imageKey);
  const active = c.state === "ACTIVE";
  return (
    <article className={cn("flex flex-col overflow-hidden rounded-[var(--radius-card)] border bg-white sm:flex-row", featured ? "border-brand/50 border-l-[5px] border-l-brand shadow-[var(--shadow-lift)]" : "border-line-strong shadow-[var(--shadow-soft)]")}>
      {img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className={cn("aspect-[16/9] w-full border-b border-line object-cover sm:border-b-0 sm:border-r", featured ? "sm:w-72" : "sm:w-56")} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          {c.course.isDemo && <DemoBadge />}
          {c.state === "EXPIRED" && <span className="rounded-full bg-warning-tint px-2 py-0.5 text-xs font-semibold text-warning">Изтекъл достъп</span>}
          {c.state === "REVOKED" && <span className="rounded-full bg-danger-tint px-2 py-0.5 text-xs font-semibold text-danger">Прекратен достъп</span>}
          {c.completedAt && <span className="rounded-full bg-success-tint px-2 py-0.5 text-xs font-semibold text-success">Завършен</span>}
        </div>
        <h2 className={cn("font-extrabold leading-snug text-navy", featured ? "text-xl" : "text-lg")}><Link href={`/courses/${c.course.slug}`} className="hover:text-brand-hover">{c.course.title}</Link></h2>
        <div className="flex items-center gap-3">
          <ProgressBar value={c.percent} label={`Прогрес в ${c.course.title}`} className={featured ? "h-2.5" : undefined} />
          <span className={cn("shrink-0 text-right font-extrabold text-navy tabular", featured ? "w-14 text-xl" : "w-12 text-base")}>{c.percent}%</span>
        </div>
        <p className="text-sm text-muted">
          {c.lastLesson ? <>Последен урок: <span className="text-body">{c.lastLesson.title}</span></> : "Още не сте започнали"}
          {" · "}
          {c.expiresAt ? `Достъп до ${formatDate(c.expiresAt)}` : "Неограничен достъп"}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {active ? (
            <LinkButton href={`/learn/${c.course.slug}`} size={featured ? "lg" : "sm"}>{featured && <PlayCircle className="h-5 w-5" aria-hidden />}{c.percent > 0 ? "Продължи обучението" : "Започни"}</LinkButton>
          ) : (
            <LinkButton href={`/courses/${c.course.slug}`} size="sm" variant="outline">{c.state === "EXPIRED" ? "Поднови достъпа" : "Виж курса"}</LinkButton>
          )}
          {active && <LinkButton href={`/learn/${c.course.slug}/results`} size={featured ? "lg" : "sm"} variant="ghost">Резултати</LinkButton>}
        </div>
      </div>
    </article>
  );
}
