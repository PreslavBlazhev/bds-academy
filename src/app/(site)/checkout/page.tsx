import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container, Card, Alert } from "@/components/ui/misc";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { OrderSummary } from "@/components/checkout/order-summary";
import { requireUser } from "@/lib/auth/current";
import { priceCart } from "@/services/orders";
import { availableProviders } from "@/lib/payments/providers";
import { getSettings } from "@/services/settings";
import { randomToken } from "@/lib/security/crypto";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Завършване на поръчката", robots: { index: false } };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const priced = await priceCart(user.id);
  if (priced.lines.length === 0) redirect("/cart");
  const commerce = await getSettings("commerce");
  const providers = availableProviders().map((p) => ({ id: p.id, label: p.label }));
  const hasDemo = priced.lines.some((l) => l.isDemo);
  return (
    <div className="-mb-24 border-b border-line-strong bg-surface pb-24">
    <Container className="py-10 sm:py-12">
      <h1 className="text-[1.75rem] font-extrabold text-navy sm:text-3xl">Завършване на поръчката</h1>
      {priced.issues.map((i) => <Alert key={i} tone="warning" className="mt-4">{i}</Alert>)}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem] lg:gap-10">
        <div className="space-y-8">
          <section aria-labelledby="customer" className="rounded-[var(--radius-card)] border border-line-strong bg-white p-6 shadow-[var(--shadow-soft)]">
            <h2 id="customer" className="text-lg font-extrabold text-navy">Данни за клиента</h2>
            <dl className="mt-3 grid gap-2 text-[15px] sm:grid-cols-2">
              <div><dt className="text-sm text-muted">Име</dt><dd className="font-medium text-ink">{user.firstName} {user.lastName}</dd></div>
              <div><dt className="text-sm text-muted">Имейл</dt><dd className="font-medium text-ink break-all">{user.email}</dd></div>
            </dl>
          </section>
          {hasDemo && <Alert tone="info" title="Демо покупка">Поръчката съдържа демо курс. Плащането е само тестово и се отбелязва като демо в отчетите.</Alert>}
          {commerce.checkoutNote && <Alert tone="info">{commerce.checkoutNote}</Alert>}
          <CheckoutForm
            idempotencyKey={randomToken(24)}
            providers={providers}
            isFree={priced.totalCents === 0}
            requireBilling={commerce.requireBillingDetails}
            totalLabel={formatMoney(priced.totalCents)}
          />
        </div>
        <Card className="order-first h-fit border-t-4 border-t-brand p-6 lg:order-none lg:sticky lg:top-24">
          <h2 className="mb-4 text-lg font-extrabold text-navy">Вашата поръчка</h2>
          <OrderSummary {...priced} couponCode={priced.coupon?.code} />
        </Card>
      </div>
    </Container>
    </div>
  );
}
