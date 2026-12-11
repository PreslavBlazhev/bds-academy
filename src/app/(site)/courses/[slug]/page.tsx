import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BarChart3, CalendarClock, CheckCircle2, Clock, FileText, Globe2, Layers, Lock, PlayCircle, Timer } from "lucide-react";
import { Container, DemoBadge } from "@/components/ui/misc";
import { FaqList } from "@/components/shared/faq-list";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { CourseCard } from "@/components/courses/course-card";
import { PurchasePanel } from "@/components/courses/purchase-panel";
import { getCurrentUser } from "@/lib/auth/current";
import { getPublicCourse, relatedCourses } from "@/services/catalog";
import { getAccessState } from "@/services/access";
import { viewerCourseState } from "@/services/viewer";
import { trackEvent } from "@/services/analytics";
import { getSettings } from "@/services/settings";
import { can } from "@/lib/permissions";
import { renderMarkdown } from "@/lib/security/sanitize";
import { accessLabel, formatDate, formatDuration, FORMAT_LABELS, LEVEL_LABELS, parseJsonList, plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = await getPublicCourse(slug);
  if (!course) return { title: "Курсът не е намерен" };
  const seo = await getSettings("seo");
  const og = mediaUrl(course.ogImageKey) ?? mediaUrl(course.imageKey);
  return {
    title: course.seoTitle || course.title,
    description: course.seoDescription || course.shortDescription,
    alternates: { canonical: course.canonicalUrl || `/courses/${course.slug}` },
    robots: course.noIndex || (course.isDemo && !seo.indexDemoContent) ? { index: false, follow: true } : undefined,
    openGraph: { title: course.title, description: course.shortDescription, ...(og ? { images: [og] } : {}) },
  };
}

const lessonIcon = { VIDEO: PlayCircle, TEXT: FileText, PRESENTATION: FileText, EXERCISE: CheckCircle2, QUIZ: BarChart3 } as const;

export default async function CoursePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const user = await getCurrentUser();
  const staffPreview = preview === "1" && !!user && (can(user.role, "courses.manage_all") || can(user.role, "courses.manage_assigned"));
  const course = await getPublicCourse(slug, { includeUnpublished: staffPreview });
  if (!course) notFound();

  const [access, related, viewer] = await Promise.all([
    getAccessState(user?.id, course.id),
    relatedCourses(course.id, course.categoryId),
    viewerCourseState(user?.id),
  ]);
  if (!staffPreview) await trackEvent({ type: "COURSE_VIEW", courseId: course.id });

  const audience = parseJsonList(course.audience);
  const outcomes = parseJsonList(course.outcomes);
  const skills = parseJsonList(course.skills);
  const prerequisites = parseJsonList(course.prerequisites);
  const includes = parseJsonList(course.includes);
  const instructor = course.instructors[0]?.instructor;
  const img = mediaUrl(course.imageKey);
  const firstPreview = course.sections.flatMap((s) => s.lessons).find((l) => l.isPreview);
  const base = process.env.APP_URL ?? "http://localhost:3000";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.shortDescription,
    inLanguage: course.language,
    provider: { "@type": "Organization", name: (await getSettings("site")).name, url: base },
    offers: { "@type": "Offer", price: (course.effectivePriceCents / 100).toFixed(2), priceCurrency: "EUR", category: course.isFree ? "Free" : "Paid" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
  };

  const facts = [
    { icon: BarChart3, label: "Ниво", value: LEVEL_LABELS[course.level] },
    { icon: Clock, label: "Продължителност", value: course.durationSeconds ? formatDuration(course.durationSeconds) : "—" },
    { icon: Layers, label: "Съдържание", value: `${plural(course.sections.length, "модул", "модула")}, ${plural(course.lessonCount, "урок", "урока")}` },
    { icon: Globe2, label: "Език", value: course.language === "bg" ? "Български" : course.language.toUpperCase() },
    { icon: Timer, label: "Достъп", value: accessLabel(course) },
    { icon: Award, label: "Сертификат", value: course.certificateEnabled ? "Да, при изпълнени условия" : "Не" },
    ...(course.startsAt ? [{ icon: CalendarClock, label: "Начало", value: formatDate(course.startsAt) }] : []),
    ...(course.enrollmentEndsAt ? [{ icon: CalendarClock, label: "Запис до", value: formatDate(course.enrollmentEndsAt) }] : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {staffPreview && course.status !== "PUBLISHED" && (
        <div className="bg-warning-tint py-2 text-center text-sm font-semibold text-warning">Преглед на непубликуван курс — видим само за администратори</div>
      )}
      <div className="border-b border-line bg-surface">
        <Container className="py-8 lg:py-12">
          <Breadcrumbs
            items={[
              { href: "/courses", label: "Курсове" },
              ...(course.category ? [{ href: `/categories/${course.category.slug}`, label: course.category.name }] : []),
              { label: course.title },
            ]}
          />
          <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {course.isDemo && <DemoBadge />}
                {course.category && (
                  <Link href={`/categories/${course.category.slug}`} className="text-sm font-semibold text-brand-hover hover:underline">
                    {course.category.name}
                  </Link>
                )}
                <span className="text-sm text-muted">· {FORMAT_LABELS[course.format]}</span>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.025em] sm:text-4xl">{course.title}</h1>
              <p className="mt-4 max-w-2xl text-lg text-body">{course.shortDescription}</p>
              {instructor && (
                <p className="mt-5 text-[15px] text-muted">
                  Преподавател:{" "}
                  <Link href={`/instructors/${instructor.slug}`} className="font-semibold text-ink hover:text-brand-hover">
                    {instructor.name}
                  </Link>
                </p>
              )}
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-10">
        <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
          <div className="min-w-0 space-y-14">
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt="" className="aspect-[16/9] w-full rounded-[var(--radius-card)] border border-line object-cover lg:hidden" />
            )}
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-3">
              {facts.map((f) => (
                <div key={f.label} className="bg-white p-4">
                  <dt className="flex items-center gap-1.5 text-sm text-muted">
                    <f.icon className="h-4 w-4" aria-hidden />
                    {f.label}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>

            {course.description && (
              <section aria-labelledby="about">
                <h2 id="about" className="text-2xl font-bold">За курса</h2>
                <div className="prose-bds mt-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(course.description) }} />
              </section>
            )}

            {(outcomes.length > 0 || skills.length > 0) && (
              <section aria-labelledby="learn" className="rounded-[var(--radius-card)] border border-line p-6 sm:p-8">
                <h2 id="learn" className="text-2xl font-bold">Какво ще научите</h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {outcomes.map((o) => (
                    <li key={o} className="flex gap-3 text-[15px]">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
                      {o}
                    </li>
                  ))}
                </ul>
                {skills.length > 0 && (
                  <>
                    <h3 className="mt-8 text-base font-semibold">Умения, които ще придобиете</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {skills.map((s) => (
                        <li key={s} className="rounded-full bg-tint px-3 py-1 text-sm font-medium text-brand-deep">{s}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            <div className="grid gap-10 sm:grid-cols-2">
              {audience.length > 0 && (
                <section aria-labelledby="audience">
                  <h2 id="audience" className="text-xl font-bold">За кого е подходящ</h2>
                  <ul className="mt-4 space-y-2.5 text-[15px]">
                    {audience.map((a) => <li key={a} className="flex gap-2.5"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{a}</li>)}
                  </ul>
                </section>
              )}
              {prerequisites.length > 0 && (
                <section aria-labelledby="prereq">
                  <h2 id="prereq" className="text-xl font-bold">Предварителни изисквания</h2>
                  <ul className="mt-4 space-y-2.5 text-[15px]">
                    {prerequisites.map((a) => <li key={a} className="flex gap-2.5"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{a}</li>)}
                  </ul>
                </section>
              )}
            </div>

            <section aria-labelledby="curriculum">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 id="curriculum" className="text-2xl font-bold">Учебна програма</h2>
                <p className="text-sm text-muted">
                  {plural(course.sections.length, "модул", "модула")} · {plural(course.lessonCount, "урок", "урока")}
                  {course.durationSeconds ? ` · ${formatDuration(course.durationSeconds)}` : ""}
                </p>
              </div>
              <div className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line">
                {course.sections.map((s, si) => (
                  <details key={s.id} open={si === 0} className="group [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 hover:bg-surface">
                      <span className="font-semibold text-ink">{s.title}</span>
                      <span className="shrink-0 text-sm text-muted">{plural(s.lessons.length, "урок", "урока")}</span>
                    </summary>
                    <ul className="border-t border-line bg-surface/50 px-2 py-2">
                      {s.lessons.map((l) => {
                        const Icon = lessonIcon[l.type];
                        const open = l.isPreview || access === "ACTIVE";
                        return (
                          <li key={l.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px]">
                            <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                            {open ? (
                              <Link href={`/learn/${course.slug}/${l.slug}`} className="min-w-0 flex-1 truncate text-ink hover:text-brand-hover hover:underline">{l.title}</Link>
                            ) : (
                              <span className="min-w-0 flex-1 truncate text-body">{l.title}</span>
                            )}
                            {l.isPreview && access !== "ACTIVE" && <span className="rounded-full bg-tint px-2 py-0.5 text-xs font-semibold text-brand-deep">Безплатен преглед</span>}
                            {!open && <Lock className="h-4 w-4 shrink-0 text-muted" aria-label="Заключен урок" />}
                            <span className="w-14 shrink-0 text-right text-sm text-muted tabular">{l.durationSeconds ? formatDuration(l.durationSeconds) : ""}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                ))}
              </div>
            </section>

            {includes.length > 0 && (
              <section aria-labelledby="includes">
                <h2 id="includes" className="text-2xl font-bold">Какво включва курсът</h2>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {includes.map((i) => <li key={i} className="flex gap-2.5 text-[15px]"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />{i}</li>)}
                </ul>
              </section>
            )}

            {course.certificateEnabled && (
              <section aria-labelledby="cert" className="flex gap-5 rounded-[var(--radius-card)] border border-tint-strong bg-tint p-6">
                <Award className="h-8 w-8 shrink-0 text-brand" aria-hidden />
                <div>
                  <h2 id="cert" className="text-lg font-bold">Сертификат при завършване</h2>
                  <p className="mt-1 text-[15px] text-body">
                    {course.completionRule || `Необходим прогрес: ${course.certMinProgress}%.`} Всеки сертификат има уникален код за онлайн проверка.
                    {course.isDemo && " За демо курса сертификатът е обозначен с DEMO."}
                  </p>
                </div>
              </section>
            )}

            {instructor && (
              <section aria-labelledby="instructor">
                <h2 id="instructor" className="text-2xl font-bold">Преподавател</h2>
                <div className="mt-4 flex gap-5 rounded-[var(--radius-card)] border border-line p-6">
                  <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-tint font-display text-xl font-bold text-brand-deep">
                    {mediaUrl(instructor.photoKey) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(instructor.photoKey)!} alt="" className="h-full w-full object-cover" />
                    ) : (
                      instructor.name.charAt(0)
                    )}
                  </span>
                  <div>
                    <Link href={`/instructors/${instructor.slug}`} className="text-lg font-bold text-ink hover:text-brand-hover">{instructor.name}</Link>
                    {instructor.title && <p className="text-sm text-muted">{instructor.title}</p>}
                    {instructor.bio && <p className="mt-2 text-[15px]">{instructor.bio}</p>}
                  </div>
                </div>
              </section>
            )}

            {course.faqs.length > 0 && (
              <section aria-labelledby="faq">
                <h2 id="faq" className="mb-4 text-2xl font-bold">Често задавани въпроси</h2>
                <FaqList items={course.faqs} />
              </section>
            )}
          </div>

          <aside className="lg:row-span-2">
            <div className="lg:sticky lg:top-24">
              <PurchasePanel
                course={{
                  id: course.id,
                  slug: course.slug,
                  isFree: course.isFree,
                  isDemo: course.isDemo,
                  priceCents: course.effectivePriceCents,
                  basePriceCents: course.priceCents,
                  onSale: course.onSale,
                  saleEndsAt: course.saleEndsAt,
                  accessText: accessLabel(course),
                  imageUrl: img,
                  includes: includes.slice(0, 5),
                  allowRepurchase: course.allowRepurchase,
                }}
                access={access}
                firstPreviewHref={firstPreview ? `/learn/${course.slug}/${firstPreview.slug}` : null}
                favorite={viewer.favorites.has(course.id)}
                loggedIn={!!user}
              />
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related" className="mt-20">
            <h2 id="related" className="mb-6 text-2xl font-bold">Свързани курсове</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => <CourseCard key={c.id} course={c} owned={viewer.owned.has(c.id)} favorite={viewer.favorites.has(c.id)} />)}
            </div>
          </section>
        )}
      </Container>
    </>
  );
}
