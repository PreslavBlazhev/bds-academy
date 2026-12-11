import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { DateBadge } from "@/components/content/events";
import { Container, DemoBadge, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { EVENT_KIND_LABELS, formatDateTime, TIME_ZONE } from "@/lib/format";

export const metadata = { title: "Календар", description: "Предстоящи курсове, семинари и уъркшопи.", alternates: { canonical: "/calendar" } };

type Item = { id: string; date: Date; title: string; href: string; kind: string; isDemo: boolean; meta: string };

export default async function CalendarPage() {
  const now = new Date();
  const [events, courses] = await Promise.all([
    db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 60 }),
    db.course.findMany({ where: { status: "PUBLISHED", startsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 60, select: { id: true, slug: true, title: true, startsAt: true, isDemo: true } }),
  ]);
  const items: Item[] = [
    ...events.map((e) => ({ id: e.id, date: e.startsAt, title: e.title, href: `/${e.kind === "WORKSHOP" ? "workshops" : "seminars"}/${e.slug}`, kind: EVENT_KIND_LABELS[e.kind], isDemo: e.isDemo, meta: e.isOnline ? "Онлайн" : e.location ?? "Присъствено" })),
    ...courses.map((c) => ({ id: c.id, date: c.startsAt!, title: c.title, href: `/courses/${c.slug}`, kind: "Курс — начало", isDemo: c.isDemo, meta: "Онлайн" })),
  ].sort((a, b) => +a.date - +b.date);
  const monthFmt = new Intl.DateTimeFormat("bg-BG", { month: "long", year: "numeric", timeZone: TIME_ZONE });
  const groups = new Map<string, Item[]>();
  for (const i of items) { const k = monthFmt.format(i.date); groups.set(k, [...(groups.get(k) ?? []), i]); }
  return (
    <>
      <PageHeader title="Календар" description="Всички предстоящи дати на едно място. Часовете са по българско време.">
        <Breadcrumbs items={[{ label: "Календар" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        {items.length === 0 ? <EmptyState title="Няма насрочени дати">Новите курсове и събития ще се появят тук.</EmptyState> : (
          <div className="max-w-4xl space-y-12">
            {[...groups].map(([month, list]) => (
              <section key={month} aria-label={month}>
                <h2 className="mb-2 text-xl font-bold capitalize">{month}</h2>
                <ul className="divide-y divide-line">
                  {list.map((i) => (
                    <li key={i.id}>
                      <Link href={i.href} className="group flex gap-5 py-4">
                        <DateBadge date={i.date} />
                        <div className="min-w-0">
                          <p className="text-sm text-muted">{i.kind} · {formatDateTime(i.date)} · {i.meta}</p>
                          <p className="mt-0.5 text-lg font-bold text-ink group-hover:text-brand-hover">{i.title}</p>
                          {i.isDemo && <DemoBadge className="mt-1.5" />}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        <p className="mt-10 flex flex-wrap gap-2 text-sm text-muted">Вижте също: <Link href="/upcoming" className="font-semibold text-brand-hover hover:underline">Предстоящи курсове</Link> · <Link href="/seminars" className="font-semibold text-brand-hover hover:underline">Семинари</Link> · <Link href="/workshops" className="font-semibold text-brand-hover hover:underline">Уъркшопи</Link></p>
      </Container>
    </>
  );
}
