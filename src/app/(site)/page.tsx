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
import { EVENT_KIND_LABELS, formatDate, formatDateTime } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { safeReturnTo } from "@/lib/security/redirect";

export default async function HomePage() {
  const [home, user] = await Promise.all([getSettings("home"), getCurrentUser()]);
  const now = new Date();
  const [categories, featured, programs, events, upcomingCourses, faqs, viewer] = await Promise.all([
    getCategoriesWithCounts(),
    getCourseCards({ isFeatured: true }, 6, [{ popularity: "desc" }, { publishedAt: "desc" }]),
    db.program.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, take: 3, include: { modules: { include: { module: { include: { _count: { select: { courses: true } } } } } } } }),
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
      <section key="categories" aria-labelledby="h-categories" className="py-20">
        <Container>
          <SectionHeading
            title={<span id="h-categories">Направления</span>}
            description="Изберете тематика и разгледайте наличните обучения."
            action={<Link href="/categories" className="text-[15px] font-semibold text-brand-hover hover:underline">Всички направления →</Link>}
          />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleCats.map((c) => (
              <li key={c.id}>
                <Link href={`/categories/${c.slug}`} className="group flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-white p-4 transition-colors hover:border-brand/40 hover:bg-surface">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-tint text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                    <CategoryIcon name={c.icon} className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">{c.name}</span>
                    <span className="text-sm text-muted">{c.courseCount === 1 ? "1 обучение" : `${c.courseCount} обучения`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    ),
    featured: fallbackFeatured.length > 0 && (
      <section key="featured" aria-labelledby="h-featured" className="border-y border-line bg-surface py-20">
        <Container>
          <SectionHeading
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
      <section key="how" aria-labelledby="h-how" className="py-20">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-start">
            <div>
              <h2 id="h-how" className="text-2xl font-bold sm:text-[1.75rem]">Как работи</h2>
              <p className="mt-3 max-w-md text-muted">Три стъпки от избора на курс до първия урок. Без сложни настройки.</p>
              <LinkButton href="/how-it-works" variant="link" className="mt-4">Подробно как работи академията →</LinkButton>
            </div>
            <ol className="relative grid gap-4">
              {[
                { icon: Search, t: "Изберете обучение", d: "Разгледайте каталога, филтрирайте по направление и ниво, гледайте безплатните уроци." },
                { icon: UserPlus, t: "Създайте профил и се запишете", d: "Регистрацията отнема минута. Достъпът се отключва веднага след потвърдено плащане." },
                { icon: CalendarDays, t: "Учете в удобно за Вас време", d: "Продължавате от мястото, където сте спрели — на компютър, таблет или телефон." },
              ].map((s, i) => (
                <li key={s.t} className="flex gap-5 rounded-[var(--radius-card)] border border-line bg-white p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand font-display font-bold text-white tabular">{i + 1}</span>
                  <div>
                    <h3 className="flex items-center gap-2 text-lg font-bold">
                      <s.icon className="h-5 w-5 text-brand" aria-hidden />
                      {s.t}
                    </h3>
                    <p className="mt-1 text-[15px] text-muted">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>
    ),
    benefits: (
      <section key="benefits" aria-labelledby="h-benefits" className="bg-brand-deep py-20 text-white">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <h2 id="h-benefits" className="text-2xl font-bold text-white sm:text-[1.75rem]">Защо да учите тук</h2>
              <p className="mt-3 max-w-md text-blue-100">Всичко, от което имате нужда за обучението, е на едно място — от видеото до сертификата.</p>
            </div>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {[
                { icon: ClipboardList, t: "Подредено учебно съдържание", d: "Модули и кратки уроци в ясна последователност." },
                { icon: FileCheck2, t: "Практически материали", d: "Работни листове, презентации и задачи към уроците." },
                { icon: LineChart, t: "Проследяване на прогреса", d: "Виждате завършените уроци и какво следва." },
                { icon: Devices, t: "Достъп от всяко устройство", d: "Прогресът се синхронизира между устройствата." },
                { icon: BookOpenCheck, t: "Сертификати", d: "Издават се автоматично при изпълнени условия и се проверяват онлайн." },
              ].map((b) => (
                <div key={b.t}>
                  <dt className="flex gap-4 font-semibold text-white"><b.icon className="mt-0.5 h-6 w-6 shrink-0 text-blue-300" aria-hidden />{b.t}</dt>
                  <dd className="mt-1 pl-10 text-[15px] text-blue-100">{b.d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>
    ),
    programs: programs.length > 0 && (
      <section key="programs" aria-labelledby="h-programs" className="py-20">
        <Container>
          <SectionHeading
            title={<span id="h-programs">Учебни програми</span>}
            description="Последователност от курсове, подредени в учебен план."
            action={<Link href="/programs" className="text-[15px] font-semibold text-brand-hover hover:underline">Всички програми →</Link>}
          />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((p) => {
              const courseCount = p.modules.reduce((s, m) => s + m.module._count.courses, 0);
              return (
                <Link key={p.id} href={`/programs/${p.slug}`} className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition-shadow hover:shadow-[var(--shadow-lift)]">
                  {mediaUrl(p.imageKey) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(p.imageKey)!} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    {p.isDemo && <DemoBadge className="mb-2 self-start" />}
                    <h3 className="text-lg font-bold group-hover:text-brand-hover">{p.title}</h3>
                    <p className="mt-2 text-[15px] text-muted">{p.summary}</p>
                    <p className="mt-auto pt-4 text-sm text-body">
                      {p.modules.length} {p.modules.length === 1 ? "модул" : "модула"} · {courseCount} {courseCount === 1 ? "курс" : "курса"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </Container>
      </section>
    ),
    upcoming: (events.length > 0 || upcomingCourses.length > 0) && (
      <section key="upcoming" aria-labelledby="h-upcoming" className="border-y border-line bg-surface py-20">
        <Container>
          <SectionHeading
            title={<span id="h-upcoming">Предстоящи обучения</span>}
            action={<Link href="/calendar" className="text-[15px] font-semibold text-brand-hover hover:underline">Календар →</Link>}
          />
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/${e.kind === "WORKSHOP" ? "workshops" : "seminars"}/${e.slug}`} className="flex flex-col gap-1 p-5 hover:bg-surface sm:flex-row sm:items-center sm:gap-6">
                  <span className="w-44 shrink-0 text-sm font-semibold text-brand-hover tabular">{formatDateTime(e.startsAt)}</span>
                  <span className="flex-1 font-semibold text-ink">{e.title}</span>
                  <span className="text-sm text-muted">{EVENT_KIND_LABELS[e.kind]}{e.isOnline ? " · онлайн" : ""}</span>
                </Link>
              </li>
            ))}
            {upcomingCourses.map((c) => (
              <li key={c.id}>
                <Link href={`/courses/${c.slug}`} className="flex flex-col gap-1 p-5 hover:bg-surface sm:flex-row sm:items-center sm:gap-6">
                  <span className="w-44 shrink-0 text-sm font-semibold text-brand-hover tabular">{formatDate(c.startsAt)}</span>
                  <span className="flex-1 font-semibold text-ink">{c.title}</span>
                  <span className="text-sm text-muted">Курс</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    ),
    faq: faqs.length > 0 && (
      <section key="faq" aria-labelledby="h-faq" className="py-20">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 id="h-faq" className="text-2xl font-bold sm:text-[1.75rem]">Често задавани въпроси</h2>
            <p className="mt-3 text-muted">Не намирате отговор? <Link href="/contact" className="font-semibold text-brand-hover hover:underline">Пишете ни</Link>.</p>
          </div>
          <FaqList items={faqs} />
        </Container>
      </section>
    ),
    cta: (
      <section key="cta" aria-labelledby="h-cta" className="pb-4 pt-8">
        <Container>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[20px] border border-tint-strong bg-tint px-8 py-12 sm:px-12 lg:flex-row lg:items-center">
            <div>
              <h2 id="h-cta" className="text-2xl font-bold sm:text-3xl">{home.ctaTitle}</h2>
              <p className="mt-2 max-w-xl text-body">{home.ctaText}</p>
            </div>
            <LinkButton href="/courses" size="lg">
              Към каталога <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
          </div>
        </Container>
      </section>
    ),
  };

  return (
    <>
      <section className="overflow-hidden">
        <Container className="grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <div className="animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-tint-strong bg-tint px-3 py-1 text-sm font-semibold text-brand-deep">
              {home.heroBadge}
            </p>
            <h1 className="mt-5 text-[2.5rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-5xl lg:text-[3.4rem]">{home.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-body">{home.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href={safeReturnTo(home.primaryCtaHref, "/courses")} size="lg">
                {home.primaryCtaLabel}
              </LinkButton>
              <LinkButton href={safeReturnTo(home.secondaryCtaHref, "/how-it-works")} size="lg" variant="outline">
                {home.secondaryCtaLabel}
              </LinkButton>
            </div>
          </div>
          <div className="animate-rise [animation-delay:120ms]">
            {heroImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={heroImage} alt="" className="w-full rounded-[18px] border border-line shadow-[var(--shadow-lift)]" />
            ) : (
              <HeroPreview />
            )}
          </div>
        </Container>
      </section>
      {sections.map((key) => blocks[key] ?? null)}
    </>
  );
}
