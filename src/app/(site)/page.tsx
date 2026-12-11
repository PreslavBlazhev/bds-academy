import Link from "next/link";
import { ArrowRight, BookOpenCheck, CalendarDays, ClipboardList, Devices, FileCheck2, LineChart, Search, UserPlus } from "@/components/shared/home-icons";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { CourseCard } from "@/components/courses/course-card";
import { CategoryIcon } from "@/components/shared/category-icon";
import { FaqList } from "@/components/shared/faq-list";
import { LinkButton } from "@/components/ui/button";
import { Container, DemoBadge, SectionHeading } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { getCategoriesWithCounts, getCourseCards } from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { viewerCourseState } from "@/services/viewer";
import { EVENT_KIND_LABELS, formatDate } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { accentClass } from "@/lib/accent";
import { cn } from "@/lib/cn";
import { safeReturnTo } from "@/lib/security/redirect";

export default async function HomePage() {
  const [home, user] = await Promise.all([getSettings("home"), getCurrentUser()]);
  const now = new Date();
  const [categories, featured, programs, events, upcomingCourses, faqs, viewer] = await Promise.all([
    getCategoriesWithCounts(),
    getCourseCards({ isFeatured: true }, 6, [{ popularity: "desc" }, { publishedAt: "desc" }]),
    db.program.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, take: 3, include: { modules: { orderBy: { sortOrder: "asc" }, include: { module: { include: { _count: { select: { courses: true } } } } } } } }),
    db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gt: now } }, orderBy: { startsAt: "asc" }, take: 4 }),
    getCourseCards({ startsAt: { gt: now } }, 3, [{ startsAt: "asc" }]),
    db.fAQ.findMany({ where: { isVisible: true, onHome: true }, orderBy: { sortOrder: "asc" }, take: 8 }),
    viewerCourseState(user?.id),
  ]);
  const fallbackFeatured = featured.length ? featured : await getCourseCards({}, 3);
  const heroImage = mediaUrl(home.heroImageKey);
  const visibleCats = categories.filter((c) => c.courseCount > 0);
  const sections = home.sections.filter((s) => s.visible).map((s) => s.key);

  const blocks: Record<string, React.ReactNode> = {
    categories: visibleCats.length > 0 && (
      <section key="categories" aria-labelledby="h-categories" className="bg-white py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Какво можете да учите"
            title={<span id="h-categories">Направления</span>}
            description="Изберете тематика и разгледайте наличните обучения."
            action={<Link href="/categories" className="text-[15px] font-bold text-brand-hover hover:underline">Всички направления →</Link>}
          />
          <ul className={cn("grid gap-4 sm:grid-cols-2", visibleCats.length === 3 || visibleCats.length > 4 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
            {visibleCats.map((c) => (
              <li key={c.id} className={accentClass(c)}>
                <Link
                  href={`/categories/${c.slug}`}
                  className="group flex h-full items-center gap-4 rounded-[var(--radius-card)] border border-line-strong/80 border-l-4 border-l-[var(--accent)] bg-white p-5 shadow-[var(--shadow-soft)] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent)]">
                    <CategoryIcon name={c.icon} className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-bold leading-snug text-ink">{c.name}</span>
                    <span className="text-sm text-muted">{c.courseCount === 1 ? "1 обучение" : `${c.courseCount} обучения`}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    ),
    featured: fallbackFeatured.length > 0 && (
      <section key="featured" aria-labelledby="h-featured" className="border-y border-line-strong bg-tint py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Започнете оттук"
            title={<span id="h-featured">Препоръчани курсове</span>}
            description="Подбрани обучения, с които да започнете."
            action={<LinkButton href="/courses" variant="outline" size="sm">Всички курсове</LinkButton>}
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fallbackFeatured.map((c) => (
              <CourseCard key={c.id} course={c} owned={viewer.owned.has(c.id)} favorite={viewer.favorites.has(c.id)} />
            ))}
          </div>
        </Container>
      </section>
    ),
    how: (
      <section key="how" aria-labelledby="h-how" className="bg-white py-20 sm:py-28">
        <Container>
          <SectionHeading
            eyebrow="Три стъпки"
            title={<span id="h-how">Как работи</span>}
            description="От избора на курс до първия урок. Без сложни настройки."
            action={<LinkButton href="/how-it-works" variant="link">Подробно как работи академията →</LinkButton>}
          />
          <ol className="relative grid gap-8 lg:grid-cols-3 lg:gap-10">
            {/* Свързваща линия: вертикална на телефон, хоризонтална на desktop */}
            <span aria-hidden className="absolute bottom-6 left-6 top-6 w-0.5 bg-tint-strong lg:hidden" />
            <span aria-hidden className="absolute left-[3rem] right-[calc(33.333%-1rem)] top-6 hidden h-0.5 bg-gradient-to-r from-brand to-tint-strong lg:block" />
            {[
              { icon: Search, t: "Изберете обучение", d: "Разгледайте каталога, филтрирайте по направление и ниво, гледайте безплатните уроци." },
              { icon: UserPlus, t: "Създайте профил и се запишете", d: "Регистрацията отнема минута. Достъпът се отключва веднага след потвърдено плащане." },
              { icon: CalendarDays, t: "Учете в удобно за Вас време", d: "Продължавате от мястото, където сте спрели — на компютър, таблет или телефон." },
            ].map((s, i) => (
              <li key={s.t} className="relative flex gap-5 lg:block">
                <span className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand font-display text-lg font-extrabold text-white shadow-[0_0_0_6px_#fff] tabular">{i + 1}</span>
                <div className="lg:mt-6">
                  <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
                    <s.icon className="h-5 w-5 text-brand" aria-hidden />
                    {s.t}
                  </h3>
                  <p className="mt-1.5 max-w-sm text-[15px] text-body">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    ),
    benefits: (
      <section key="benefits" aria-labelledby="h-benefits" className="on-dark bg-navy py-20 text-white">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.5fr]">
            <SectionHeading
              onDark
              eyebrow="Учебната среда"
              title={<span id="h-benefits">Защо да учите тук</span>}
              description="Всичко, от което имате нужда за обучението, е на едно място — от видеото до сертификата."
              className="mb-0 self-start"
            />
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {[
                { icon: ClipboardList, t: "Подредено учебно съдържание", d: "Модули и кратки уроци в ясна последователност." },
                { icon: FileCheck2, t: "Практически материали", d: "Работни листове, презентации и задачи към уроците." },
                { icon: LineChart, t: "Проследяване на прогреса", d: "Виждате завършените уроци и какво следва." },
                { icon: Devices, t: "Достъп от всяко устройство", d: "Прогресът се синхронизира между устройствата." },
                { icon: BookOpenCheck, t: "Сертификати", d: "Издават се автоматично при изпълнени условия и се проверяват онлайн." },
              ].map((b) => (
                <div key={b.t} className="border-t border-white/15 pt-5">
                  <dt className="flex gap-4 font-semibold text-white"><b.icon className="mt-0.5 h-6 w-6 shrink-0 text-[#9cc2ff]" aria-hidden />{b.t}</dt>
                  <dd className="mt-1 pl-10 text-[15px] text-blue-100">{b.d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>
    ),
    programs: programs.length > 0 && (
      <section key="programs" aria-labelledby="h-programs" className="bg-white py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Учебна пътека"
            title={<span id="h-programs">Учебни програми</span>}
            description="Последователност от курсове, подредени в учебен план."
            action={<Link href="/programs" className="text-[15px] font-bold text-brand-hover hover:underline">Всички програми →</Link>}
          />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((p) => {
              const courseCount = p.modules.reduce((s, m) => s + m.module._count.courses, 0);
              const shown = p.modules.slice(0, 4);
              return (
                <Link key={p.id} href={`/programs/${p.slug}`} className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)]">
                  <div className="border-b border-line-strong bg-tint px-5 pb-4 pt-5">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-brand">
                      <span className="rounded bg-brand px-1.5 py-0.5 text-white">Програма</span>
                      {p.modules.length} {p.modules.length === 1 ? "модул" : "модула"} · {courseCount} {courseCount === 1 ? "курс" : "курса"}
                      {p.isDemo && <DemoBadge />}
                    </p>
                    <h3 className="mt-2 text-xl font-extrabold text-navy group-hover:text-brand-hover">{p.title}</h3>
                    {p.summary && <p className="mt-1.5 line-clamp-2 text-[15px] text-body">{p.summary}</p>}
                  </div>
                  <ol className="relative flex-1 px-5 py-4" aria-label="Модули в програмата">
                    <span aria-hidden className="absolute bottom-7 left-[2.05rem] top-7 w-0.5 bg-tint-strong" />
                    {shown.map((m, i) => (
                      <li key={m.moduleId} className="relative flex items-center gap-3 py-1.5">
                        <span className="relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-brand bg-white text-[11px] font-extrabold text-brand tabular">{i + 1}</span>
                        <span className="min-w-0 text-[15px] font-medium text-ink">{m.module.title}</span>
                      </li>
                    ))}
                    {p.modules.length > shown.length && <li className="pl-9 pt-1 text-sm text-muted">+ още {p.modules.length - shown.length}</li>}
                  </ol>
                  <p className="border-t border-line px-5 py-3 text-sm font-bold text-brand-hover">Към учебния план →</p>
                </Link>
              );
            })}
          </div>
        </Container>
      </section>
    ),
    upcoming: (events.length > 0 || upcomingCourses.length > 0) && (
      <section key="upcoming" aria-labelledby="h-upcoming" className="border-y border-line-strong bg-tint py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="В календара"
            title={<span id="h-upcoming">Предстоящи обучения</span>}
            action={<Link href="/calendar" className="text-[15px] font-bold text-brand-hover hover:underline">Календар →</Link>}
          />
          <ul className="grid gap-3">
            {[
              ...events.map((e) => ({ id: e.id, href: `/${e.kind === "WORKSHOP" ? "workshops" : "seminars"}/${e.slug}`, date: e.startsAt, title: e.title, kind: `${EVENT_KIND_LABELS[e.kind]}${e.isOnline ? " · онлайн" : ""}`, time: true })),
              ...upcomingCourses.map((c) => ({ id: c.id, href: `/courses/${c.slug}`, date: c.startsAt!, title: c.title, kind: "Курс", time: false })),
            ].map((it) => (
              <li key={it.id}>
                <Link href={it.href} className="group flex items-stretch overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]">
                  <span className="flex w-20 shrink-0 flex-col items-center justify-center bg-navy py-3 text-white sm:w-24">
                    <span className="font-display text-[1.75rem] font-extrabold leading-none tabular">{formatDate(it.date, { day: "numeric" })}</span>
                    <span className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-[#9cc2ff]">{formatDate(it.date, { month: "short" }).replace(".", "")}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
                    <span className="min-w-0 flex-1 text-[17px] font-bold text-ink group-hover:text-brand-hover">{it.title}</span>
                    <span className="text-sm text-muted tabular">
                      {it.kind} · {formatDate(it.date, it.time ? { weekday: "short", hour: "2-digit", minute: "2-digit" } : { weekday: "long", year: "numeric" })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    ),
    faq: faqs.length > 0 && (
      <section key="faq" aria-labelledby="h-faq" className="bg-white py-16 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <SectionHeading eyebrow="Помощ" title={<span id="h-faq">Често задавани въпроси</span>} className="mb-3" />
            <p className="text-body">Не намирате отговор? <Link href="/contact" className="font-bold text-brand-hover hover:underline">Пишете ни</Link>.</p>
          </div>
          <FaqList items={faqs} />
        </Container>
      </section>
    ),
    cta: (
      <section key="cta" aria-labelledby="h-cta" className="pb-4 pt-8">
        <Container>
          <div className="on-dark bg-grad-dark relative flex flex-col items-start justify-between gap-7 overflow-hidden rounded-[20px] px-7 py-12 text-white shadow-[var(--shadow-lift)] sm:px-12 lg:flex-row lg:items-center">
            <div className="relative max-w-2xl">
              <h2 id="h-cta" className="text-[1.75rem] font-extrabold text-white sm:text-[2.25rem]">{home.ctaTitle}</h2>
              <p className="mt-3 text-lg text-blue-100">{home.ctaText}</p>
            </div>
            <LinkButton href="/courses" size="lg" className="btn-on-dark relative h-14 shrink-0 px-8 text-[17px]">
              Към каталога <ArrowRight className="h-5 w-5" aria-hidden />
            </LinkButton>
          </div>
        </Container>
      </section>
    ),
  };

  return (
    <>
      <section className="bg-grad-light relative overflow-hidden border-b border-line-strong">
        <Container className="grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-24">
          <div className="animate-rise relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full border border-tint-strong bg-white px-3 py-1 text-sm font-bold text-brand shadow-[var(--shadow-soft)]">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand" />
              {home.heroBadge}
            </p>
            <h1 className="mt-5 text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-navy sm:text-5xl lg:text-[3.4rem]">{home.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-body">{home.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href={safeReturnTo(home.primaryCtaHref, "/courses")} size="lg" className="h-13 px-7 text-[17px]">
                {home.primaryCtaLabel} <ArrowRight className="h-5 w-5" aria-hidden />
              </LinkButton>
              <LinkButton href={safeReturnTo(home.secondaryCtaHref, "/how-it-works")} size="lg" variant="outline" className="h-13">
                {home.secondaryCtaLabel}
              </LinkButton>
            </div>
          </div>
          <div className="animate-rise relative [animation-delay:120ms]">
            {/* Декорация само около визуализацията: фина мрежа и тънки геометрични линии */}
            <div aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-12 hidden sm:block">
              <div className="bg-grid-lines absolute inset-0 [mask-image:radial-gradient(ellipse_70%_65%_at_55%_50%,#000_35%,transparent_75%)]" />
              <svg className="absolute -right-6 -top-4 h-40 w-40 text-brand/35" viewBox="0 0 160 160" fill="none">
                <circle cx="80" cy="80" r="79" stroke="currentColor" />
                <circle cx="80" cy="80" r="52" stroke="currentColor" strokeDasharray="3 6" />
              </svg>
              <svg className="absolute -bottom-2 left-2 h-24 w-56 text-brand/40" viewBox="0 0 224 96" fill="none">
                <path d="M0 95 L96 1 H224" stroke="currentColor" />
                <path d="M24 95 L120 1" stroke="currentColor" strokeDasharray="2 5" />
              </svg>
            </div>
            <div className="relative">
              {heroImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={heroImage} alt="" className="w-full rounded-[18px] border border-line-strong bg-white shadow-[var(--shadow-lift)]" />
              ) : (
                <HeroPreview />
              )}
            </div>
          </div>
        </Container>
      </section>
      {sections.map((key) => blocks[key] ?? null)}
    </>
  );
}
