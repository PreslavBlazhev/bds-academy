import { Receipt } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { Badge, EmptyState, DemoBadge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Поръчки" };
const tone = (s: string) => (s === "PAID" ? "success" : s === "FAILED" || s === "CANCELLED" ? "danger" : s.includes("REFUND") ? "warning" : "neutral") as "success" | "danger" | "warning" | "neutral";

export default async function OrdersPage() {
  const user = await requireUser("/dashboard/orders");
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  return (
    <>
      <DashHeader title="Поръчки" description="История на покупките и статус на плащанията." />
      {orders.length === 0 ? (
        <EmptyState icon={Receipt} title="Нямате поръчки" action={<LinkButton href="/courses">Разгледай курсовете</LinkButton>}>Тук ще виждате всички свои покупки.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-[var(--radius-card)] border border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular text-ink">{o.number}</span>
                  <Badge tone={tone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                  {o.isDemo && <DemoBadge />}
                </div>
                <span className="text-sm text-muted">{formatDateTime(o.createdAt)}</span>
              </div>
              <ul className="mt-3 space-y-1 text-[15px]">
                {o.items.map((i) => <li key={i.id} className="flex justify-between gap-4"><span>{i.titleSnapshot}</span><span className="tabular">{formatMoney(i.unitPriceCents)}</span></li>)}
              </ul>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-[15px]">
                <span className="text-muted">{o.discountCents > 0 ? `Отстъпка ${formatMoney(o.discountCents)}${o.couponCode ? ` (${o.couponCode})` : ""}` : o.payments[0] ? `Метод: ${o.payments[0].provider === "mock" ? "тестово плащане" : o.payments[0].provider}` : ""}</span>
                <span className="font-bold tabular">Общо {formatMoney(o.totalCents)}</span>
              </div>
              {["PENDING", "PROCESSING"].includes(o.status) && o.payments[0]?.provider === "mock" && (
                <LinkButton href={`/checkout/mock/${o.payments[0].id}`} size="sm" className="mt-3">Завърши плащането</LinkButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
