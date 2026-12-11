import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Поръчки" };

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; demo?: string; page?: string }> }) {
  await requirePermission("orders.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.OrderWhereInput = {
    ...(q ? { OR: [{ number: { contains: q.toUpperCase() } }, { customerEmail: { contains: q.toLowerCase() } }, { customerName: { contains: q } }] } : {}),
    ...(sp.status && sp.status in ORDER_STATUS_LABELS ? { status: sp.status as "PAID" } : {}),
    ...(sp.demo === "only" ? { isDemo: true } : sp.demo === "hide" ? { isDemo: false } : {}),
  };
  const [rows, total, sum] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 30, take: 30, include: { items: { select: { titleSnapshot: true } } } }),
    db.order.count({ where }),
    db.order.aggregate({ where: { ...where, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } }, _sum: { totalCents: true, refundedCents: true } }),
  ]);
  return (
    <>
      <AdminHeader title="Поръчки и плащания" description={`${total} поръчки · платени по филтъра: ${formatMoney((sum._sum.totalCents ?? 0) - (sum._sum.refundedCents ?? 0))} нетно`} />
      <FilterBar>
        <label className="sr-only" htmlFor="q">Търсене</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Номер, имейл или име…" className="h-10 w-64" />
        <label className="sr-only" htmlFor="status">Статус</label>
        <Select id="status" name="status" defaultValue={sp.status ?? ""} className="h-10 w-48"><option value="">Всички статуси</option>{Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <label className="sr-only" htmlFor="demo">Демо</label>
        <Select id="demo" name="demo" defaultValue={sp.demo ?? ""} className="h-10 w-44"><option value="">С демо поръчки</option><option value="hide">Без демо</option><option value="only">Само демо</option></Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма поръчки" /> : (
        <Table>
          <thead><tr><Th>Номер</Th><Th>Клиент</Th><Th>Продукти</Th><Th>Сума</Th><Th>Статус</Th><Th>Метод</Th><Th>Дата</Th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-surface/60">
                <Td><Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:underline">{o.number}</Link>{o.isDemo && <Badge tone="warning" className="ml-2">DEMO</Badge>}</Td>
                <Td>{o.customerName}<span className="block text-xs text-muted">{o.customerEmail}</span></Td>
                <Td className="max-w-xs truncate">{o.items.map((i) => i.titleSnapshot).join(", ")}</Td>
                <Td className="tabular">{formatMoney(o.totalCents)}{o.refundedCents > 0 && <span className="block text-xs text-danger">−{formatMoney(o.refundedCents)}</span>}</Td>
                <Td><Badge tone={o.status === "PAID" ? "success" : o.status === "FAILED" || o.status === "CANCELLED" ? "danger" : o.status.includes("REFUND") ? "warning" : "neutral"}>{ORDER_STATUS_LABELS[o.status]}</Badge></Td>
                <Td>{o.provider === "mock" ? "Тестово" : o.provider === "free" ? "Безплатно" : o.provider}</Td>
                <Td>{formatDateTime(o.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 30)} href={(p) => `/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.status ? { status: sp.status } : {}), ...(sp.demo ? { demo: sp.demo } : {}), page: String(p) })}`} />
    </>
  );
}
