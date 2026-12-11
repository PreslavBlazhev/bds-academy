import { daysAgo } from "@/lib/datetime";
import Link from "next/link";
import { AdminHeader, Table, Td, Th } from "@/components/admin/admin-ui";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";

export const metadata = { title: "Кампании и UTM" };
const TYPES = ["LP_VIEW", "COURSE_VIEW", "CTA_CLICK", "REGISTRATION", "CHECKOUT_STARTED", "PURCHASE"] as const;
const TYPE_LABELS: Record<string, string> = { LP_VIEW: "Посещения", COURSE_VIEW: "Прегледи на курс", CTA_CLICK: "Кликове", REGISTRATION: "Регистрации", CHECKOUT_STARTED: "Започнати плащания", PURCHASE: "Покупки" };

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requirePermission("marketing.manage");
  const days = [7, 30, 90, 365].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const since = daysAgo(days);
  const [campaigns, grouped, revenue] = await Promise.all([
    db.campaign.findMany({ orderBy: { createdAt: "desc" } }),
    db.campaignEvent.groupBy({ by: ["utmSource", "utmCampaign", "type"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    db.campaignEvent.groupBy({ by: ["utmSource", "utmCampaign"], where: { createdAt: { gte: since }, type: "PURCHASE" }, _sum: { valueCents: true } }),
  ]);
  const rows = new Map<string, { source: string; campaign: string; counts: Record<string, number>; revenue: number }>();
  for (const g of grouped) {
    const k = `${g.utmSource ?? ""}|${g.utmCampaign ?? ""}`;
    const r = rows.get(k) ?? { source: g.utmSource ?? "директно", campaign: g.utmCampaign ?? "—", counts: {}, revenue: 0 };
    r.counts[g.type] = g._count._all;
    rows.set(k, r);
  }
  for (const r of revenue) { const row = rows.get(`${r.utmSource ?? ""}|${r.utmCampaign ?? ""}`); if (row) row.revenue = r._sum.valueCents ?? 0; }
  const list = [...rows.values()].sort((a, b) => (b.counts.PURCHASE ?? 0) - (a.counts.PURCHASE ?? 0) || (b.counts.LP_VIEW ?? 0) - (a.counts.LP_VIEW ?? 0));
  return (
    <div className="space-y-8">
      <AdminHeader title="Кампании и UTM" description="Събитията се записват от собствената система на академията — без външни скриптове." actions={<LinkButton href="/admin/r/campaigns/new" size="sm">Нова кампания</LinkButton>} />
      <nav aria-label="Период" className="flex gap-2">{[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin/campaigns?days=${d}`} aria-current={d === days ? "page" : undefined} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${d === days ? "bg-brand text-white" : "bg-surface text-body hover:bg-tint"}`}>{d} дни</Link>)}</nav>
      <section aria-labelledby="utm">
        <h2 id="utm" className="mb-3 text-lg font-bold">Резултати по източник и кампания</h2>
        <Table>
          <thead><tr><Th>Източник</Th><Th>Кампания</Th>{TYPES.map((t) => <Th key={t} className="text-right">{TYPE_LABELS[t]}</Th>)}<Th className="text-right">Приходи</Th><Th className="text-right">Конверсия</Th></tr></thead>
          <tbody>
            {list.map((r) => {
              const v = r.counts.LP_VIEW ?? r.counts.COURSE_VIEW ?? 0;
              return (
                <tr key={`${r.source}|${r.campaign}`}>
                  <Td className="font-medium text-ink">{r.source}</Td><Td>{r.campaign}</Td>
                  {TYPES.map((t) => <Td key={t} className="text-right tabular">{r.counts[t] ?? 0}</Td>)}
                  <Td className="text-right tabular">{formatMoney(r.revenue)}</Td>
                  <Td className="text-right tabular">{v ? `${(((r.counts.PURCHASE ?? 0) / v) * 100).toFixed(1).replace(".", ",")}%` : "—"}</Td>
                </tr>
              );
            })}
            {list.length === 0 && <tr><Td className="text-muted">Няма събития за периода.</Td></tr>}
          </tbody>
        </Table>
      </section>
      <section aria-labelledby="camps">
        <h2 id="camps" className="mb-3 text-lg font-bold">Кампании</h2>
        <Card className="divide-y divide-line">
          {campaigns.map((c) => <Link key={c.id} href={`/admin/r/campaigns/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface"><span className="font-semibold text-ink">{c.name}</span><span className="font-mono text-xs text-muted">{c.utmCampaign}</span><span className="flex-1" />{c.isDemo && <Badge tone="warning">DEMO</Badge>}<Badge tone={c.isActive ? "success" : "neutral"}>{c.isActive ? "Активна" : "Неактивна"}</Badge></Link>)}
          {campaigns.length === 0 && <p className="px-5 py-3 text-sm text-muted">Няма създадени кампании.</p>}
        </Card>
      </section>
    </div>
  );
}
