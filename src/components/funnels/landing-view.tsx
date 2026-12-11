import Link from "next/link";
import { BookOpen, CheckCircle2, Clock, Award, PlayCircle, Timer } from "lucide-react";
import type { LoadedLanding } from "@/services/landing";
import { faqItems, lines, parseSectionData } from "@/features/funnels/sections";
import { renderMarkdown } from "@/lib/security/sanitize";
import { accessLabel, formatDate, formatDuration, formatMoney, LEVEL_LABELS, parseJsonList, plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { buttonClass } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/misc";

const wrap = "mx-auto max-w-[1100px] px-5 sm:px-8";

/** Рекламна страница: спокойна, подредена, без фалшива спешност. Всички цифри идват от курса. */
export function LandingView({ data, startHref, preview }: { data: LoadedLanding; startHref: string; preview: boolean }) {
  const { content, course, offerPriceCents, couponCode, notStarted, expired, lp } = data;
  const available = !notStarted && !expired && !!course && course.status === "PUBLISHED";
  const price = course ? (course.isFree ? 0 : offerPriceCents ?? course.effectivePriceCents) : null;
  const oldPrice = course && !course.isFree && (offerPriceCents != null || course.onSale) ? course.priceCents : null;
  const includes = course ? parseJsonList(course.includes) : [];
  const cta = (label: string, big = false) =>
    available ? (
      <a href={startHref} rel="nofollow" className={buttonClass("primary", big ? "lg" : "md")}>{label}</a>
    ) : (
      <span className={buttonClass("outline", big ? "lg" : "md", "pointer-events-none opacity-70")} aria-disabled>{notStarted ? `Офертата започва на ${formatDate(lp.startsAt)}` : "Офертата е изтекла"}</span>
    );
  const priceBlock = course && (
    <div className="flex flex-wrap items-baseline gap-x-3">
      <span className="text-3xl font-extrabold tabular text-ink">{course.isFree ? "Безплатно" : formatMoney(price!)}</span>
      {oldPrice != null && <span className="text-lg tabular text-muted line-through">{formatMoney(oldPrice)}</span>}
      {offerPriceCents != null && couponCode && <span className="text-sm text-body">с промокод <strong className="font-mono">{couponCode}</strong>, приложен автоматично</span>}
    </div>
  );

  return (
    <article>
      {preview && <div className="bg-warning-tint py-2 text-center text-sm font-semibold text-ink">Преглед на черновата — посетителите виждат публикуваната версия.</div>}
      {lp.isDemo && <div className={`${wrap} pt-6`}><Alert tone="warning" title="Демонстрационна страница">Това е примерна маркетингова страница. Курсът е демо и плащането е само тестово.</Alert></div>}

      <section className="border-b border-line bg-white">
        <div className={`${wrap} grid gap-10 py-14 md:py-20 lg:grid-cols-[1.25fr_1fr] lg:items-center`}>
          <div className="animate-rise">
            <h1 className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight text-ink md:text-5xl">{content.headline}</h1>
            {content.subheadline && <p className="mt-5 max-w-xl text-pretty text-lg text-body">{content.subheadline}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-5">
              {cta(course?.isFree ? "Запиши се безплатно" : "Запиши се", true)}
              {course && <Link href={`/courses/${course.slug}`} className="text-[15px] font-semibold text-brand-hover hover:underline">Пълно описание на курса</Link>}
            </div>
            {lp.endsAt && available && <p className="mt-4 text-sm text-muted">Офертата е валидна до {formatDate(lp.endsAt)}.</p>}
          </div>
          {course && (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
              {mediaUrl(course.imageKey) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(course.imageKey)!} alt="" className="aspect-[16/9] w-full object-cover" />
              ) : null}
              <div className="space-y-4 p-6">
                <p className="font-bold text-ink">{course.title}</p>
                <ul className="grid grid-cols-2 gap-3 text-sm text-body">
                  <li className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-brand" aria-hidden />{plural(course.lessonCount, "урок", "урока")}</li>
                  <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-brand" aria-hidden />{formatDuration(course.durationSeconds)}</li>
                  <li className="flex items-center gap-2"><Timer className="h-4 w-4 text-brand" aria-hidden />{accessLabel(course)}</li>
                  <li className="flex items-center gap-2"><Award className="h-4 w-4 text-brand" aria-hidden />{course.certificateEnabled ? "Сертификат" : LEVEL_LABELS[course.level]}</li>
                </ul>
                <div className="border-t border-line pt-4">{priceBlock}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {content.body && <section className={`${wrap} py-12`}><div className="prose-bds max-w-3xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(content.body) }} /></section>}

      {content.sections.map((s, i) => {
        const d = parseSectionData(s.data);
        const bg = i % 2 === 1 ? "bg-surface" : "bg-white";
        const title = s.title ? <h2 className="text-2xl font-bold tracking-tight text-ink md:text-3xl">{s.title}</h2> : null;
        switch (s.type) {
          case "TEXT":
            return <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}<div className="prose-bds mt-5 max-w-3xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(typeof d.body === "string" ? d.body : "") }} /></div></section>;
          case "PROBLEM":
          case "AUDIENCE":
          case "BENEFITS": {
            const items = lines(d.items);
            if (!items.length) return null;
            
            return (
              <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}
                <ul className="mt-7 grid gap-x-10 gap-y-4 md:grid-cols-2">
                  {items.map((t) => <li key={t} className="flex gap-3 text-[17px] text-body">{s.type === "BENEFITS" ? <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-brand" aria-hidden /> : <span className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />}{t}</li>)}
                </ul>
              </div></section>
            );
          }
          case "CURRICULUM":
            if (!course) return null;
            return (
              <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}
                <ol className="mt-7 max-w-3xl divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
                  {course.sections.map((sec, n) => (
                    <li key={sec.id} className="px-5 py-4">
                      <p className="font-semibold text-ink"><span className="mr-2 tabular text-muted">{n + 1}.</span>{sec.title}</p>
                      <ul className="mt-2 space-y-1.5 pl-6 text-[15px] text-body">
                        {sec.lessons.map((l) => <li key={l.id} className="flex items-center gap-2">{l.type === "VIDEO" ? <PlayCircle className="h-4 w-4 shrink-0 text-muted" aria-hidden /> : <BookOpen className="h-4 w-4 shrink-0 text-muted" aria-hidden />}{l.title}{l.isPreview && <Badge tone="brand">Безплатен преглед</Badge>}</li>)}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div></section>
            );
          case "INCLUDES":
            if (!course) return null;
            return (
              <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}
                <ul className="mt-7 grid gap-x-10 gap-y-3 md:grid-cols-2">
                  {(includes.length ? [...includes, ...(course.certificateEnabled ? ["Сертификат за завършване"] : [])] : [`${plural(course.lessonCount, "урок", "урока")} · ${formatDuration(course.durationSeconds)}`, accessLabel(course), ...(course.resourceCount ? [plural(course.resourceCount, "материал", "материала") + " за изтегляне"] : []), ...(course.quizzes.length ? ["Тест за проверка на знанията"] : []), ...(course.certificateEnabled ? ["Сертификат за завършване"] : [])]).map((t) => <li key={t} className="flex gap-3 text-[16px] text-body"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />{t}</li>)}
                </ul>
              </div></section>
            );
          case "INSTRUCTOR":
            if (!course?.instructors.length) return null;
            return (
              <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}
                <div className="mt-7 space-y-6">
                  {course.instructors.map(({ instructor }) => (
                    <div key={instructor.id} className="flex max-w-3xl gap-5">
                      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-tint text-xl font-bold text-brand-deep">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {mediaUrl(instructor.photoKey) ? <img src={mediaUrl(instructor.photoKey)!} alt="" className="h-full w-full object-cover" /> : instructor.name.charAt(0)}
                      </div>
                      <div><p className="text-lg font-bold text-ink">{instructor.name}</p>{instructor.title && <p className="text-sm text-muted">{instructor.title}</p>}{instructor.bio && <p className="mt-2 text-[15px] text-body">{instructor.bio}</p>}</div>
                    </div>
                  ))}
                </div>
              </div></section>
            );
          case "FAQ": {
            const items = faqItems(d.items);
            if (!items.length) return null;
            return (
              <section key={s.id} className={bg}><div className={`${wrap} py-14`}>{title}
                <div className="mt-7 max-w-3xl divide-y divide-line border-y border-line">
                  {items.map((f) => (
                    <details key={f.q} className="group py-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-xl text-muted transition-transform duration-200 group-open:rotate-45">+</span></summary>
                      <p className="mt-2 whitespace-pre-line text-[15px] text-body">{f.a}</p>
                    </details>
                  ))}
                </div>
              </div></section>
            );
          }
          case "PRICING":
            if (!course) return null;
            return (
              <section key={s.id} id="price" className={bg}><div className={`${wrap} py-14`}>
                <div className="mx-auto max-w-xl rounded-[var(--radius-card)] border border-line bg-white p-8 text-center shadow-soft">
                  {title}
                  <div className="mt-5 flex justify-center">{priceBlock}</div>
                  <p className="mt-2 text-sm text-muted">Цените са в евро. {accessLabel(course)}.</p>
                  <div className="mt-6">{cta(course.isFree ? "Запиши се безплатно" : "Запиши се", true)}</div>
                  {typeof d.note === "string" && d.note && <p className="mt-4 text-sm text-muted">{d.note}</p>}
                </div>
              </div></section>
            );
          case "CTA":
            return (
              <section key={s.id} className="bg-brand-deep text-white"><div className={`${wrap} py-14 text-center`}>
                {s.title && <h2 className="text-2xl font-bold tracking-tight text-white md:text-3xl">{s.title}</h2>}
                {typeof d.text === "string" && d.text && <p className="mx-auto mt-3 max-w-xl text-white/85">{d.text}</p>}
                <div className="mt-7">{available ? <a href={startHref} rel="nofollow" className={buttonClass("secondary", "lg")}>{typeof d.button === "string" && d.button ? d.button : "Запиши се"}</a> : cta("")}</div>
              </div></section>
            );
          default:
            return null;
        }
      })}
    </article>
  );
}
