import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock, Award, Eye, PlayCircle, Timer } from "lucide-react";
import type { LoadedLanding } from "@/services/landing";
import { faqItems, lines, parseSectionData } from "@/features/funnels/sections";
import { renderMarkdown } from "@/lib/security/sanitize";
import { accessLabel, formatDate, formatDuration, formatMoney, LEVEL_LABELS, parseJsonList, plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { buttonClass } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/misc";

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
      <a href={startHref} rel="nofollow" className={buttonClass("primary", big ? "lg" : "md", big ? "h-14 px-8 text-[17px]" : undefined)}>{label}{big && <ArrowRight className="h-5 w-5" aria-hidden />}</a>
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
      {lp.isDemo && (
        <div className="border-b border-amber-200 bg-amber-50" role="note">
          <p className={`${wrap} flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-sm text-amber-900`}>
            <DemoBadge /> <strong className="font-semibold">Демонстрационна страница.</strong> Курсът е демо и плащането е само тестово.
          </p>
        </div>
      )}

      <section className="bg-grad-light border-b border-line-strong">
        <div className={`${wrap} grid gap-10 py-14 md:py-20 lg:grid-cols-[1.25fr_1fr] lg:items-center`}>
          <div className="animate-rise">
            <h1 className="text-balance text-[2.25rem] font-extrabold leading-[1.1] tracking-tight text-navy [overflow-wrap:anywhere] md:text-5xl">{content.headline}</h1>
            {content.subheadline && <p className="mt-5 max-w-xl text-pretty text-lg text-body">{content.subheadline}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              {cta(course?.isFree ? "Запиши се безплатно" : "Запиши се", true)}
              {course && <Link href={`/courses/${course.slug}`} className="text-sm font-medium text-body underline decoration-line-strong underline-offset-4 hover:text-brand-hover hover:decoration-brand">Пълно описание на курса</Link>}
            </div>
            {lp.endsAt && available && <p className="mt-4 text-sm text-muted">Офертата е валидна до {formatDate(lp.endsAt)}.</p>}
          </div>
          {course && (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-line-strong border-t-4 border-t-brand bg-white shadow-[var(--shadow-lift)]">
              {mediaUrl(course.imageKey) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(course.imageKey)!} alt="" className="aspect-[16/9] w-full object-cover" />
              ) : null}
              <div className="space-y-4 p-6">
                <p className="text-lg font-extrabold text-navy">{course.title}</p>
                <ul className="grid grid-cols-2 gap-3 text-sm text-body">
                  <li className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-brand" aria-hidden />{plural(course.lessonCount, "урок", "урока")}</li>
                  <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-brand" aria-hidden />{formatDuration(course.durationSeconds)}</li>
                  <li className="flex items-center gap-2"><Timer className="h-4 w-4 text-brand" aria-hidden />{accessLabel(course)}</li>
                  <li className="flex items-center gap-2"><Award className="h-4 w-4 text-brand" aria-hidden />{course.certificateEnabled ? "Сертификат" : LEVEL_LABELS[course.level]}</li>
                </ul>
                <div className="border-t border-line pt-4"><p className="mb-1 text-xs font-bold uppercase tracking-[0.1em] text-brand">Цена</p>{priceBlock}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {content.body && <section className={`${wrap} py-12`}><div className="prose-bds max-w-3xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(content.body) }} /></section>}

      {content.sections.map((s, i) => {
        const d = parseSectionData(s.data);
        const bg = i % 2 === 1 ? "border-y border-line-strong bg-tint" : "bg-white";
        const title = s.title ? (
          <h2 className="text-[1.625rem] font-extrabold tracking-tight text-navy md:text-[2rem]">
            <span aria-hidden className="mb-4 block h-1 w-10 rounded-full bg-brand [.text-center_&]:mx-auto" />
            {s.title}
          </h2>
        ) : null;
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
                <ol className="mt-7 max-w-3xl divide-y divide-line-strong overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-card)]">
                  {course.sections.map((sec, n) => (
                    <li key={sec.id} className="px-5 py-4">
                      <p className="flex items-center gap-3 font-bold text-ink"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-navy text-xs font-extrabold text-white tabular">{n + 1}</span>{sec.title}</p>
                      <ul className="mt-2 space-y-1.5 pl-10 text-[15px] text-body">
                        {sec.lessons.map((l) => <li key={l.id} className="flex items-center gap-2">{l.type === "VIDEO" ? <PlayCircle className="h-4 w-4 shrink-0 text-muted" aria-hidden /> : <BookOpen className="h-4 w-4 shrink-0 text-muted" aria-hidden />}{l.title}{l.isPreview && <span className="inline-flex items-center gap-1 rounded-full border border-green-300 bg-success-tint px-2 py-0.5 text-xs font-bold text-success"><Eye className="h-3.5 w-3.5" aria-hidden />Безплатен преглед</span>}</li>)}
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
                <div className="mt-7 max-w-3xl divide-y divide-line-strong overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white">
                  {items.map((f) => (
                    <details key={f.q} className="group border-l-4 border-transparent px-5 py-4 open:border-brand open:bg-tint">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-bold text-ink [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-xl text-brand transition-transform duration-200 group-open:rotate-45">+</span></summary>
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
                <div className="mx-auto max-w-xl rounded-[var(--radius-card)] border border-line-strong border-t-4 border-t-brand bg-white p-8 text-center shadow-[var(--shadow-lift)]">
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
              <section key={s.id} className="on-dark bg-grad-dark text-white"><div className={`${wrap} py-16 text-center`}>
                {s.title && <h2 className="text-[1.75rem] font-extrabold tracking-tight text-white md:text-[2.25rem]">{s.title}</h2>}
                {typeof d.text === "string" && d.text && <p className="mx-auto mt-3 max-w-xl text-lg text-blue-100">{d.text}</p>}
                <div className="mt-7">{available ? <a href={startHref} rel="nofollow" className={buttonClass("primary", "lg", "btn-on-dark h-14 px-8 text-[17px]")}>{typeof d.button === "string" && d.button ? d.button : "Запиши се"}</a> : cta("")}</div>
              </div></section>
            );
          default:
            return null;
        }
      })}
    </article>
  );
}
