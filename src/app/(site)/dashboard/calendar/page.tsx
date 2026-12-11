import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { EmptyState } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata = { title: "Календар" };

export default async function MyCalendarPage() {
  const user = await requireUser("/dashboard/calendar");
  const now = new Date();
  const soon = new Date(now.getTime() + 14 * 86400_000);
  const [regs, expiring, starting] = await Promise.all([
    db.eventRegistration.findMany({ where: { userId: user.id, event: { startsAt: { gte: now } } }, include: { event: true }, orderBy: { event: { startsAt: "asc" } } }),
    db.courseAccess.findMany({ where: { userId: user.id, status: "ACTIVE", expiresAt: { gte: now, lte: soon } }, include: { course: { select: { title: true, slug: true } } } }),
    db.courseAccess.findMany({ where: { userId: user.id, course: { startsAt: { gte: now } } }, include: { course: { select: { title: true, slug: true, startsAt: true } } } }),
  ]);
  const items = [
    ...regs.map((r) => ({ date: r.event.startsAt, title: r.event.title, kind: "Събитие", href: `/seminars/${r.event.slug}` })),
    ...expiring.map((a) => ({ date: a.expiresAt!, title: `Изтича достъпът до „${a.course.title}“`, kind: "Достъп", href: `/courses/${a.course.slug}` })),
    ...starting.map((a) => ({ date: a.course.startsAt!, title: `Начало на „${a.course.title}“`, kind: "Курс", href: `/learn/${a.course.slug}` })),
  ].sort((a, b) => +a.date - +b.date);
  return (
    <>
      <DashHeader title="Календар" description="Предстоящи събития, начални дати и изтичащ достъп." />
      {items.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Няма предстоящи събития">Разгледайте <Link href="/calendar" className="font-semibold text-brand-hover underline">календара на академията</Link>.</EmptyState>
      ) : (
        <ol className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
          {items.map((i, idx) => (
            <li key={idx} className="flex gap-5 p-5">
              <time dateTime={i.date.toISOString()} className="w-28 shrink-0 text-sm font-semibold text-ink">{formatDate(i.date)}</time>
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{i.kind}</p><Link href={i.href} className="font-semibold text-ink hover:text-brand-hover">{i.title}</Link><p className="text-sm text-muted">{formatDateTime(i.date)}</p></div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
