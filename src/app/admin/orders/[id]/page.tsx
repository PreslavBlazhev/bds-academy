import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, KeyValue, Table, Td, Th } from "@/components/admin/admin-ui";
import { Alert, Badge, Card } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Textarea } from "@/components/ui/field";
import { requirePermission } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { orderNoteAction, refundAction } from "@/features/admin/user-actions";
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Поръчка" };

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const actor = await requirePermission("orders.view");
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: true, payments: { include: { events: { orderBy: { createdAt: "asc" } } } }, history: { orderBy: { createdAt: "asc" } }, refunds: { orderBy: { createdAt: "asc" } } } });
  if (!o) notFound();
  const billing = o.billingJson ? (JSON.parse(o.billingJson) as Record<string, string>) : null;
  const utm = o.utmJson ? (JSON.parse(o.utmJson) as Record<string, string>) : null;
  const remaining = o.totalCents - o.refundedCents;
  return (
    <div className="max-w-5xl space-y-8">
      <AdminHeader back={{ href: "/admin/orders", label: "Поръчки" }} title={`Поръчка ${o.number}`} description={<span className="inline-flex items-center gap-2"><Badge tone={o.status === "PAID" ? "success" : "neutral"}>{ORDER_STATUS_LABELS[o.status]}</Badge>{o.isDemo && <Badge tone="warning">DEMO — без реално плащане</Badge>}</span>} />
      {sp.notice && <Alert tone="success">{sp.notice.slice(0, 200)}</Alert>}
      {sp.error && <Alert tone="error">{sp.error.slice(0, 200)}</Alert>}
      <Card className="p-6">
        <KeyValue items={[
          ["Клиент", <Link key="u" href={`/admin/users/${o.userId}`} className="hover:underline">{o.customerName}</Link>], ["Имейл", o.customerEmail], ["Създадена", formatDateTime(o.createdAt)], ["Платена", o.paidAt ? formatDateTime(o.paidAt) : "—"],
          ["Метод", o.provider === "mock" ? "Тестово плащане" : o.provider], ["Промокод", o.couponCode ?? "—"], ["Версия на условията", o.termsVersion ?? "—"], ["Източник (UTM)", utm ? Object.values(utm).join(" / ") : "—"],
        ]} />
        {billing && <div className="mt-5 border-t border-line pt-4 text-[14px]"><p className="font-semibold">Фактуриране</p><p className="text-body">{[billing.companyName, billing.companyId && `ЕИК ${billing.companyId}`, billing.vatNumber && `ДДС ${billing.vatNumber}`, billing.address, billing.city].filter(Boolean).join(" · ")}</p></div>}
      </Card>
      <Table>
        <thead><tr><Th>Продукт</Th><Th>Цена</Th><Th>Отстъпка</Th><Th>Общо</Th></tr></thead>
        <tbody>
          {o.items.map((i) => <tr key={i.id}><Td className="font-medium text-ink">{i.titleSnapshot}</Td><Td className="tabular">{formatMoney(i.unitPriceCents)}</Td><Td className="tabular">{i.discountCents ? `−${formatMoney(i.discountCents)}` : "—"}</Td><Td className="tabular">{formatMoney(i.totalCents)}</Td></tr>)}
          <tr><Td className="font-bold text-ink">Общо</Td><Td /><Td className="tabular">{o.discountCents ? `−${formatMoney(o.discountCents)}` : ""}</Td><Td className="font-bold tabular text-ink">{formatMoney(o.totalCents)}{o.refundedCents > 0 && <span className="block text-xs font-normal text-danger">възстановени {formatMoney(o.refundedCents)}</span>}</Td></tr>
        </tbody>
      </Table>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="hist"><h2 id="hist" className="mb-3 font-bold">История на статуса</h2>
          <Card className="divide-y divide-line">{o.history.map((h) => <div key={h.id} className="px-4 py-2.5 text-[14px]"><p className="text-ink">{h.fromStatus ? `${ORDER_STATUS_LABELS[h.fromStatus]} → ` : ""}{ORDER_STATUS_LABELS[h.toStatus]}</p><p className="text-xs text-muted">{formatDateTime(h.createdAt)}{h.note ? ` · ${h.note}` : ""}</p></div>)}</Card>
          {can(actor.role, "orders.manage") && (
            <form action={orderNoteAction} className="mt-3 flex gap-2"><input type="hidden" name="orderId" value={o.id} /><Input name="note" placeholder="Вътрешна бележка" maxLength={1000} className="h-9" aria-label="Бележка" required /><Button type="submit" variant="outline" size="sm">Добави</Button></form>
          )}
        </section>
        <section aria-labelledby="pay"><h2 id="pay" className="mb-3 font-bold">Плащания и събития от доставчика</h2>
          <Card className="divide-y divide-line">
            {o.payments.map((p) => (
              <div key={p.id} className="px-4 py-3 text-[14px]">
                <p className="font-semibold text-ink">{p.provider} · {p.status} · {formatMoney(p.amountCents)}</p>
                <p className="font-mono text-xs text-muted">{p.providerTransactionId ?? "—"}</p>
                {p.failureReason && <p className="text-xs text-danger">{p.failureReason}</p>}
                <ul className="mt-1 text-xs text-muted">{p.events.map((e) => <li key={e.id}>{formatDateTime(e.createdAt)} · {e.type} · {e.providerEventId.slice(0, 18)}…</li>)}</ul>
              </div>
            ))}
            {o.refunds.map((r) => <div key={r.id} className="px-4 py-3 text-[14px] text-danger">Възстановени {formatMoney(r.amountCents)} · {formatDateTime(r.createdAt)}{r.reason ? ` · ${r.reason}` : ""}</div>)}
          </Card>
        </section>
      </div>
      {can(actor.role, "refunds.manage") && ["PAID", "PARTIALLY_REFUNDED"].includes(o.status) && remaining > 0 && (
        <Card className="p-6">
          <h2 className="mb-1 font-bold">Възстановяване на сума</h2>
          <p className="mb-4 text-sm text-muted">Максимум {formatMoney(remaining)}. {o.provider === "mock" ? "Тестово възстановяване — без реални пари." : "Изпраща се заявка към доставчика на плащания."}</p>
          <form action={refundAction} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="orderId" value={o.id} />
            <label className="text-sm font-semibold">Сума (EUR)<Input name="amount" inputMode="decimal" defaultValue={(remaining / 100).toFixed(2).replace(".", ",")} className="mt-1" required /></label>
            <div className="flex items-end pb-2"><Checkbox name="revokeAccess" label="Прекрати достъпа до курсовете от поръчката" /></div>
            <label className="text-sm font-semibold md:col-span-2">Причина<Textarea name="reason" rows={2} maxLength={300} required className="mt-1" /></label>
            <div><Button type="submit" variant="danger">Възстанови сумата</Button></div>
          </form>
        </Card>
      )}
    </div>
  );
}
