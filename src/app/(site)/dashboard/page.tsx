import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { MyCourseCard } from "@/components/dashboard/my-course-card";
import { Alert, EmptyState, Card } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { ResendVerification } from "@/components/dashboard/account-forms";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { myCourses } from "@/services/student";
import { getCourseCards } from "@/services/catalog";
import { CourseCard } from "@/components/courses/course-card";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Общ преглед" };

export default async function DashboardHome({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser("/dashboard");
  const sp = await searchParams;
  const [courses, notifications, certCount] = await Promise.all([
    myCourses(user.id),
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 4 }),
    db.certificate.count({ where: { userId: user.id, revokedAt: null } }),
  ]);
  const active = courses.filter((c) => c.state === "ACTIVE");
  const current = [...active].filter((c) => !c.completedAt).sort((a, b) => +b.lastActivityAt - +a.lastActivityAt)[0];
  const others = courses.filter((c) => c !== current);
  const recommended = active.length < 3 ? (await getCourseCards({}, 6, [{ isFeatured: "desc" }, { publishedAt: "desc" }])).filter((c) => !courses.some((m) => m.course.id === c.id)).slice(0, 3) : [];
  return (
    <>
      <DashHeader title={`Здравейте, ${user.firstName}!`} description={active.length ? "Ето докъде сте стигнали." : "Добре дошли в BDS Academy."} />
      {sp.welcome && <Alert tone="success" className="mb-6" title="Профилът Ви е създаден">Изпратихме Ви писмо за потвърждение на имейла.</Alert>}
      {!user.emailVerified && (
        <Alert tone="info" className="mb-6" title="Потвърдете имейла си">
          Проверете пощата си за връзка за потвърждение. <ResendVerification />
        </Alert>
      )}
      <dl className="mb-8 grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-line-strong shadow-[var(--shadow-soft)]">
        {[
          ["Активни курсове", active.length],
          ["Завършени", courses.filter((c) => c.completedAt).length],
          ["Сертификати", certCount],
        ].map(([l, v]) => (
          <div key={l} className="bg-white p-4 sm:p-5">
            <dt className="text-sm font-medium text-muted">{l}</dt>
            <dd className="mt-1 text-2xl font-extrabold text-navy tabular">{v}</dd>
          </div>
        ))}
      </dl>

      {current ? (
        <section aria-labelledby="continue" className="mb-10">
          <h2 id="continue" className="mb-4 flex items-center gap-3 text-xl font-extrabold text-navy"><span aria-hidden className="h-6 w-1 rounded-full bg-brand" />Продължете оттам, където спряхте</h2>
          <MyCourseCard c={current} featured />
        </section>
      ) : courses.length === 0 ? (
        <EmptyState icon={BookOpen} title="Още нямате курсове" className="mb-10" action={<LinkButton href="/courses">Разгледай каталога</LinkButton>}>
          Запишете се в безплатен курс или изберете обучение от каталога.
        </EmptyState>
      ) : null}

      <div className="grid gap-8 xl:grid-cols-[1fr_20rem]">
        <section aria-labelledby="all">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="all" className="text-xl font-extrabold text-navy">{current ? "Други курсове" : "Моите курсове"}</h2>
            {others.length > 0 && <Link href="/dashboard/courses" className="text-sm font-semibold text-brand-hover hover:underline">Всички →</Link>}
          </div>
          <div className="space-y-4">
            {others.slice(0, 3).map((c) => <MyCourseCard key={c.accessId} c={c} />)}
            {others.length === 0 && <p className="text-[15px] text-muted">{courses.length ? "Нямате други курсове." : "Записаните курсове ще се появят тук."} <Link href="/courses" className="font-semibold text-brand-hover hover:underline">Разгледай каталога</Link></p>}
          </div>
        </section>
        <section aria-labelledby="notif">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="notif" className="text-xl font-extrabold text-navy">Известия</h2>
            <Link href="/dashboard/notifications" className="text-sm font-semibold text-brand-hover hover:underline">Всички →</Link>
          </div>
          <Card className="divide-y divide-line">
            {notifications.length === 0 && <p className="p-5 text-sm text-muted">Нямате известия.</p>}
            {notifications.map((n) => (
              <div key={n.id} className={n.readAt ? "p-4" : "border-l-[3px] border-brand bg-tint/60 p-4"}>
                <p className={n.readAt ? "text-[15px] text-body" : "text-[15px] font-semibold text-ink"}>{n.linkUrl ? <Link href={n.linkUrl} className="hover:underline">{n.title}</Link> : n.title}</p>
                <p className="mt-0.5 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
            ))}
          </Card>
        </section>
      </div>

      {recommended.length > 0 && (
        <section aria-labelledby="rec" className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="rec" className="text-xl font-extrabold text-navy">Може да Ви бъде полезно</h2>
            <Link href="/courses" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-hover hover:underline">Каталог <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((c) => <CourseCard key={c.id} course={c} headingLevel="h3" />)}
          </div>
        </section>
      )}
    </>
  );
}
