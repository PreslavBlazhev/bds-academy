import Link from "next/link";
import { AdminHeader, Table, Td, Th } from "@/components/admin/admin-ui";
import { HBarChart, TrendChart } from "@/components/admin/charts";
import { Card, Alert } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { dashboardStats, resolvePeriod } from "@/services/admin/stats";
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Табло" };

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="bg-white p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-ink tabular">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-muted">{hint}</dd>}
    </div>
  );
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ p?: string; from?: string; to?: string; demo?: string }> }) {
  const user = await requireUser("/admin");
  const sp = await searchParams;
  if (!can(user.role, "stats.view")) {
    return (
      <>
        <AdminHeader title={`Здравейте, ${user.firstName}`} description="Изберете секция от менюто." />
        <Alert tone="info">Финансовата статистика е достъпна за администратори.</Alert>
      </>
    );
  }
  const period = resolvePeriod(sp.p, sp.from, sp.to);
  const includeDemo = sp.demo === "1";
  const [s, recent, pendingReview, newMessages] = await Promise.all([
    dashboardStats(period, includeDemo),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { user: { select: { firstName: true, lastName: true } } } }),
    db.quizAttempt.count({ where: { status: "NEEDS_REVIEW" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
  ]);
  const k = s.kpi;
  const hasSales = s.series.some((p) => p.revenue > 0 || p.orders > 0);
  const maxFunnel = Math.max(1, ...s.funnel.map((f) => f.value));
  return (
    <>
      <AdminHeader title="Табло и статистика" description={`${period.label}${includeDemo ? " · включително демо данни" : " · без демо поръчки"}`} />
      <form className="mb-6 flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4" aria-label="Филтър по период">
        <label className="text-sm">
          <span className="mb-1 block font-semibold text-ink">Период</span>
          <Select name="p" defaultValue={sp.p ?? "30"} className="h-10 w-56">
            <option value="7">Последните 7 дни</option>
            <option value="30">Последните 30 дни</option>
            <option value="90">Последните 90 дни</option>
            <option value="365">Последните 12 месеца</option>
            <option value="custom">Избран период</option>
          </Select>
        </label>
        <label className="text-sm"><span className="mb-1 block font-semibold text-ink">От</span><Input type="date" name="from" defaultValue={sp.from} className="h-10" /></label>
        <label className="text-sm"><span className="mb-1 block font-semibold text-ink">До</span><Input type="date" name="to" defaultValue={sp.to} className="h-10" /></label>
        <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="demo" value="1" defaultChecked={includeDemo} className="h-4 w-4 accent-[var(--color-brand)]" /> Включи демо данни</label>
        <Button type="submit" variant="outline" size="sm" className="h-10">Покажи</Button>
      </form>

      {(pendingReview > 0 || newMessages > 0) && (
        <div className="mb-6 flex flex-wrap gap-3 text-sm">
          {pendingReview > 0 && <Link href="/admin/submissions" className="rounded-full bg-warning-tint px-3 py-1.5 font-semibold text-warning">{pendingReview} теста чакат проверка</Link>}
          {newMessages > 0 && <Link href="/admin/messages" className="rounded-full bg-tint px-3 py-1.5 font-semibold text-brand-deep">{newMessages} нови запитвания</Link>}
        </div>
      )}

      <dl className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line md:grid-cols-4">
        <Kpi label="Нетни приходи" value={formatMoney(k.revenueCents)} hint={k.refundedCents ? `след ${formatMoney(k.refundedCents)} възстановени` : undefined} />
        <Kpi label="Платени поръчки" value={k.paidOrders} hint={k.failedOrders ? `${k.failedOrders} неуспешни/отказани` : undefined} />
        <Kpi label="Средна поръчка" value={formatMoney(k.avgOrderCents)} />
        <Kpi label="Нови регистрации" value={k.registrations} hint={`${k.totalUsers} потребители общо`} />
        <Kpi label="Активни курсисти" value={k.activeStudents} hint="с активност по уроци" />
        <Kpi label="Завършени курсове" value={k.completions} />
        <Kpi label="Издадени сертификати" value={k.certificates} />
        <Kpi label="Публикувани курсове" value={k.totalCourses} />
      </dl>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5 xl:col-span-2">
          <h2 className="font-bold">Приходи{s.bucketDays > 1 ? " по седмици" : " по дни"}</h2>
          {hasSales ? <TrendChart data={s.series} metric="revenue" label="Приходи във времето" /> : <p className="py-12 text-center text-sm text-muted">Няма платени поръчки за периода.{!includeDemo && " Демо поръчките не се включват."}</p>}
        </Card>
        <Card className="p-5">
          <h2 className="font-bold">Платени поръчки</h2>
          <TrendChart data={s.series} metric="orders" label="Брой поръчки във времето" />
        </Card>
        <Card className="p-5">
          <h2 className="font-bold">Регистрации</h2>
          <TrendChart data={s.series} metric="registrations" label="Регистрации във времето" />
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-bold">Най-продавани курсове</h2>
          {s.topCourses.length ? <HBarChart data={s.topCourses.map((c) => ({ name: c.title, value: c.revenue / 100 }))} label="Приходи по курс" money /> : <p className="py-10 text-center text-sm text-muted">Няма продажби за периода.</p>}
        </Card>
        <Card className="p-5">
          <h2 className="mb-1 font-bold">Път до покупка</h2>
          <p className="mb-4 text-xs text-muted">Анонимни агрегирани събития. Посещенията се отчитат независимо от бисквитките, без лични данни.</p>
          <ol className="space-y-3">
            {s.funnel.map((f, i) => {
              const prev = i > 0 ? s.funnel[i - 1].value : null;
              return (
                <li key={f.step}>
                  <div className="flex justify-between text-sm"><span className="text-body">{f.step}</span><span className="font-semibold tabular">{f.value}{prev ? <span className="ml-2 font-normal text-muted">{Math.round((f.value / prev) * 100)}%</span> : null}</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-brand" style={{ width: `${(f.value / maxFunnel) * 100}%` }} /></div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <section className="mt-8" aria-labelledby="recent">
        <div className="mb-3 flex items-center justify-between"><h2 id="recent" className="font-bold">Последни поръчки</h2><Link href="/admin/orders" className="text-sm font-semibold text-brand-hover hover:underline">Всички →</Link></div>
        <Table>
          <thead><tr><Th>Номер</Th><Th>Клиент</Th><Th>Статус</Th><Th>Сума</Th><Th>Дата</Th></tr></thead>
          <tbody>
            {recent.map((o) => (
              <tr key={o.id}>
                <Td><Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:underline">{o.number}</Link>{o.isDemo && <span className="ml-2 text-xs text-warning">DEMO</span>}</Td>
                <Td>{o.user.firstName} {o.user.lastName}</Td>
                <Td>{ORDER_STATUS_LABELS[o.status]}</Td>
                <Td className="tabular">{formatMoney(o.totalCents)}</Td>
                <Td>{formatDateTime(o.createdAt)}</Td>
              </tr>
            ))}
            {recent.length === 0 && <tr><Td className="text-muted">Няма поръчки.</Td></tr>}
          </tbody>
        </Table>
      </section>
    </>
  );
}
