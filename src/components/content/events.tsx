import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Monitor, Users } from "lucide-react";
import type { EventKind } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Prose } from "@/components/content/cms";
import { Avatar } from "@/components/content/avatar";
import { Button, LinkButton } from "@/components/ui/button";
import { Alert, Badge, Container, DemoBadge, EmptyState, PageHeader } from "@/components/ui/misc";
import { registerEventAction } from "@/features/events/actions";
import { EVENT_KIND_LABELS, formatDateTime, formatMoney, TIME_ZONE } from "@/lib/format";

const monthDay = (d: Date) => ({
  day: new Intl.DateTimeFormat("bg-BG", { day: "numeric", timeZone: TIME_ZONE }).format(d),
  month: new Intl.DateTimeFormat("bg-BG", { month: "short", timeZone: TIME_ZONE }).format(d).replace(".", ""),
});

export function DateBadge({ date }: { date: Date }) {
  const { day, month } = monthDay(date);
  return (
    <span className="grid h-16 w-16 shrink-0 place-content-center rounded-xl border border-line bg-white text-center">
      <span className="text-2xl font-extrabold leading-none tabular text-ink">{day}</span>
      <span className="mt-1 text-xs font-semibold uppercase text-brand">{month}</span>
    </span>
  );
}

export async function EventList({ kinds, title, description, basePath, crumb }: { kinds: EventKind[]; title: string; description: string; basePath: string; crumb: string }) {
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db.event.findMany({ where: { status: "PUBLISHED", kind: { in: kinds }, startsAt: { gte: now } }, orderBy: { startsAt: "asc" } }),
    db.event.findMany({ where: { status: "PUBLISHED", kind: { in: kinds }, startsAt: { lt: now } }, orderBy: { startsAt: "desc" }, take: 6 }),
  ]);
  return (
    <>
      <PageHeader title={title} description={description}><Breadcrumbs items={[{ label: crumb }]} /></PageHeader>
      <Container className="space-y-12 py-12 sm:py-16">
        <section aria-labelledby="up">
          <h2 id="up" className="mb-4 text-2xl font-bold">Предстоящи</h2>
          {upcoming.length === 0 ? <EmptyState title="Няма насрочени събития" action={<LinkButton href="/calendar" variant="outline" size="sm">Виж календара</LinkButton>}>Следете календара — новите дати се публикуват там.</EmptyState> : (
            <ul className="max-w-4xl divide-y divide-line">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link href={`${basePath}/${e.slug}`} className="group flex gap-5 py-5">
                    <DateBadge date={e.startsAt} />
                    <div className="min-w-0">
                      <p className="text-sm text-muted">{EVENT_KIND_LABELS[e.kind]} · {formatDateTime(e.startsAt)} · {e.isOnline ? "Онлайн" : e.location ?? "Присъствено"}</p>
                      <h3 className="mt-0.5 text-lg font-bold text-ink group-hover:text-brand-hover">{e.title}</h3>
                      <p className="mt-1 text-[15px] text-body">{e.summary}</p>
                      <div className="mt-2 flex gap-2">{e.isDemo && <DemoBadge />}<Badge tone={e.priceCents ? "neutral" : "success"}>{e.priceCents ? formatMoney(e.priceCents) : "Безплатно"}</Badge></div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {past.length > 0 && (
          <section aria-labelledby="past">
            <h2 id="past" className="mb-4 text-xl font-bold text-body">Проведени</h2>
            <ul className="max-w-4xl space-y-2 text-[15px]">{past.map((e) => <li key={e.id}><Link href={`${basePath}/${e.slug}`} className="text-body hover:text-brand-hover hover:underline">{formatDateTime(e.startsAt)} — {e.title}</Link></li>)}</ul>
          </section>
        )}
      </Container>
    </>
  );
}

export async function eventMetadata(slug: string) {
  const e = await db.event.findUnique({ where: { slug } });
  return e && e.status === "PUBLISHED" ? { title: e.title, description: e.summary, robots: e.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export async function EventDetail({ slug, kinds, basePath, crumb, error }: { slug: string; kinds: EventKind[]; basePath: string; crumb: string; error?: string }) {
  const e = await db.event.findUnique({ where: { slug }, include: { instructor: true, course: { select: { slug: true, title: true, status: true } }, _count: { select: { registrations: true } } } });
  if (!e || e.status !== "PUBLISHED" || !kinds.includes(e.kind)) notFound();
  const user = await getCurrentUser();
  const registered = user ? !!(await db.eventRegistration.findUnique({ where: { eventId_userId: { eventId: e.id, userId: user.id } } })) : false;
  const past = e.startsAt < new Date();
  const full = !!e.capacity && e._count.registrations >= e.capacity;
  const href = `${basePath}/${e.slug}`;
  return (
    <>
      <PageHeader title={e.title} description={e.summary}>
        <Breadcrumbs items={[{ href: basePath, label: crumb }, { label: e.title }]} />
        <div className="mb-3 flex gap-2"><Badge tone="brand">{EVENT_KIND_LABELS[e.kind]}</Badge>{e.isDemo && <DemoBadge />}</div>
      </PageHeader>
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-10">
          {error && <Alert tone="error">{error.slice(0, 200)}</Alert>}
          {e.description ? <Prose markdown={e.description} /> : <p className="text-body">{e.summary}</p>}
          {e.instructor && (
            <section aria-labelledby="lead"><h2 id="lead" className="mb-4 text-xl font-bold">Води</h2>
              <Link href={`/instructors/${e.instructor.slug}`} className="flex items-center gap-4"><Avatar name={e.instructor.name} photoKey={e.instructor.photoKey} size="h-12 w-12 text-lg" /><span><span className="block font-semibold text-ink hover:underline">{e.instructor.name}</span>{e.instructor.title && <span className="text-sm text-muted">{e.instructor.title}</span>}</span></Link>
            </section>
          )}
        </div>
        <aside className="h-fit space-y-5 rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-soft lg:sticky lg:top-24">
          <dl className="space-y-3 text-[15px]">
            <div className="flex gap-3"><CalendarDays className="h-5 w-5 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Дата</dt><dd>{formatDateTime(e.startsAt)}{e.endsAt ? ` – ${new Intl.DateTimeFormat("bg-BG", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }).format(e.endsAt)}` : ""}</dd></div></div>
            <div className="flex gap-3">{e.isOnline ? <Monitor className="h-5 w-5 shrink-0 text-brand" aria-hidden /> : <MapPin className="h-5 w-5 shrink-0 text-brand" aria-hidden />}<div><dt className="sr-only">Място</dt><dd>{e.isOnline ? "Онлайн — връзката се изпраща на записаните" : e.location ?? "Присъствено"}</dd></div></div>
            {e.capacity && <div className="flex gap-3"><Users className="h-5 w-5 shrink-0 text-brand" aria-hidden /><div><dt className="sr-only">Места</dt><dd>{full ? "Няма свободни места" : `Свободни места: ${e.capacity - e._count.registrations}`}</dd></div></div>}
          </dl>
          <p className="text-2xl font-extrabold tabular text-ink">{e.priceCents ? formatMoney(e.priceCents) : "Безплатно"}</p>
          {past ? <p className="text-sm text-muted">Събитието е проведено.</p>
            : e.priceCents > 0 ? (e.course && e.course.status === "PUBLISHED" ? <LinkButton href={`/courses/${e.course.slug}`} className="w-full">Запиши се</LinkButton> : <LinkButton href="/contact" variant="outline" className="w-full">Запитване за участие</LinkButton>)
            : registered ? (
              <div className="space-y-3">
                <Alert tone="success">Записани сте.{e.isOnline && e.meetingUrl ? " Връзката ще намерите тук преди началото." : ""}</Alert>
                {e.isOnline && e.meetingUrl && <a href={e.meetingUrl} rel="noopener noreferrer" target="_blank" className="block text-sm font-semibold text-brand-hover underline">Връзка към срещата</a>}
                <form action={registerEventAction}><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="back" value={href} /><input type="hidden" name="op" value="cancel" /><Button type="submit" variant="ghost" size="sm">Откажи участие</Button></form>
              </div>
            ) : (
              <form action={registerEventAction}><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="back" value={href} /><Button type="submit" className="w-full" disabled={full}>{user ? "Запиши се" : "Вход и записване"}</Button></form>
            )}
        </aside>
      </Container>
    </>
  );
}
