import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Clock, Undo2, XCircle } from "lucide-react";
import { Container, Card, Alert } from "@/components/ui/misc";
import { mockPayAction } from "@/features/checkout/actions";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { mockProvider } from "@/lib/payments/providers";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Тестово плащане", robots: { index: false } };

export default async function MockPaymentPage({ params }: { params: Promise<{ paymentId: string }> }) {
  if (!mockProvider.isAvailable()) notFound();
  const user = await requireUser("/dashboard/orders");
  const { paymentId } = await params;
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { order: { include: { items: true } } } });
  if (!payment || payment.order.userId !== user.id) notFound();
  if (!["PENDING", "PROCESSING"].includes(payment.order.status)) redirect(`/checkout/${payment.order.status === "PAID" ? "success" : "failed"}?order=${payment.orderId}`);
  const options = [
    { outcome: "SUCCEEDED", label: "Успешно плащане", icon: CheckCircle2, cls: "border-green-200 hover:bg-success-tint text-success" },
    { outcome: "FAILED", label: "Неуспешно плащане", icon: XCircle, cls: "border-red-200 hover:bg-danger-tint text-danger" },
    { outcome: "CANCELLED", label: "Отказано от клиента", icon: Undo2, cls: "border-line hover:bg-surface text-body" },
    { outcome: "PENDING", label: "Изчакващо плащане", icon: Clock, cls: "border-amber-200 hover:bg-warning-tint text-warning" },
  ];
  return (
    <Container className="max-w-xl py-16">
      <Card className="p-8">
        <p className="text-sm font-semibold text-warning">Симулатор на плащания · само за разработка</p>
        <h1 className="mt-2 text-2xl font-extrabold">Тестово плащане</h1>
        <p className="mt-2 text-muted">Изберете резултат. Не се въвеждат карти и нищо не се таксува.</p>
        <dl className="mt-6 space-y-2 rounded-[var(--radius-control)] bg-surface p-4 text-[15px] tabular">
          <div className="flex justify-between"><dt className="text-muted">Поръчка</dt><dd className="font-semibold">{payment.order.number}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Продукти</dt><dd className="text-right">{payment.order.items.map((i) => i.titleSnapshot).join(", ")}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Сума</dt><dd className="font-bold text-ink">{formatMoney(payment.amountCents)}</dd></div>
        </dl>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {options.map((o) => (
            <form key={o.outcome} action={mockPayAction}>
              <input type="hidden" name="paymentId" value={payment.id} />
              <input type="hidden" name="outcome" value={o.outcome} />
              <button type="submit" className={`flex h-14 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border bg-white font-semibold transition-colors ${o.cls}`}>
                <o.icon className="h-5 w-5" aria-hidden /> {o.label}
              </button>
            </form>
          ))}
        </div>
        <Alert tone="info" className="mt-6">Резултатът се обработва като подписано сървърно събитие — достъпът се предоставя само при потвърдено плащане.</Alert>
      </Card>
    </Container>
  );
}
