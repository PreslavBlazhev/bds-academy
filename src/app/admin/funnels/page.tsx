import { daysAgo } from "@/lib/datetime";
import Link from "next/link";
import { AdminHeader, Table, Td, Th, StatusBadge } from "@/components/admin/admin-ui";
import { Badge, Card } from "@/components/ui/misc";
import { CreateFunnelForm } from "@/components/admin/funnel-forms";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/format";

export const metadata = { title: "Фунии и оферти" };

export default async function Funnels() {
  await requirePermission("marketing.manage");
  const since = daysAgo(30);
  const [pages, events, courses] = await Promise.all([
    db.landingPage.findMany({ orderBy: { createdAt: "desc" }, include: { course: { select: { title: true } } } }),
    db.campaignEvent.groupBy({ by: ["landingPageId", "type"], where: { landingPageId: { not: null }, createdAt: { gte: since } }, _count: { _all: true }, _sum: { valueCents: true } }),
    db.course.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const stat = (lp: string, t: string) => events.find((e) => e.landingPageId === lp && e.type === t);
  return (
    <div className="space-y-8">
      <AdminHeader title="Фунии и оферти" description="Landing страници за реклами: секции, промокод, UTM и статистика. Резултатите са за последните 30 дни." />
      <Table>
        <thead><tr><Th>Страница</Th><Th>Курс</Th><Th>Статус</Th><Th className="text-right">Посещения</Th><Th className="text-right">Кликове</Th><Th className="text-right">Покупки</Th><Th className="text-right">Конверсия</Th><Th className="text-right">Приходи</Th></tr></thead>
        <tbody>
          {pages.map((p) => {
            const v = stat(p.id, "LP_VIEW")?._count._all ?? 0;
            const buys = stat(p.id, "PURCHASE");
            return (
              <tr key={p.id}>
                <Td><Link href={`/admin/funnels/${p.id}`} className="font-semibold text-ink hover:underline">{p.name}</Link><span className="block font-mono text-xs text-muted">/{p.kind === "OFFER" ? "offers" : "lp"}/{p.slug}</span>{p.isDemo && <Badge tone="warning" className="mt-1">DEMO</Badge>}</Td>
                <Td>{p.course?.title ?? "—"}</Td>
                <Td><StatusBadge status={p.status} /></Td>
                <Td className="text-right tabular">{v}</Td>
                <Td className="text-right tabular">{stat(p.id, "CTA_CLICK")?._count._all ?? 0}</Td>
                <Td className="text-right tabular">{buys?._count._all ?? 0}</Td>
                <Td className="text-right tabular">{v ? `${(((buys?._count._all ?? 0) / v) * 100).toFixed(1).replace(".", ",")}%` : "—"}</Td>
                <Td className="text-right tabular">{formatMoney(buys?._sum.valueCents ?? 0)}</Td>
              </tr>
            );
          })}
          {pages.length === 0 && <tr><Td className="text-muted">Няма създадени страници.</Td></tr>}
        </tbody>
      </Table>
      <Card className="p-6"><h2 className="mb-4 text-lg font-bold">Нова страница</h2><CreateFunnelForm courses={courses.map((c) => ({ id: c.id, label: c.title }))} /></Card>
    </div>
  );
}
