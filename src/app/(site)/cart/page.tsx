import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingCart, Trash2 } from "lucide-react";
import { Container, Card, EmptyState, Alert, DemoBadge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { CouponForm } from "@/components/checkout/coupon-form";
import { OrderSummary } from "@/components/checkout/order-summary";
import { removeFromCartAction } from "@/features/cart/actions";
import { getCurrentUser } from "@/lib/auth/current";
import { priceCart } from "@/services/orders";
import { formatMoney } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Количка", robots: { index: false } };

export default async function CartPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  const priced = await priceCart(user?.id ?? null);
  const err = (await searchParams).error?.slice(0, 200);
  return (
    <Container className="py-12">
      <h1 className="text-[1.75rem] font-extrabold text-navy sm:text-3xl">Количка</h1>
      {err && <Alert tone="error" className="mt-6">{err}</Alert>}
      {priced.issues.map((i) => <Alert key={i} tone="warning" className="mt-4">{i}</Alert>)}
      {priced.lines.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="Количката е празна" className="mt-8" action={<LinkButton href="/courses">Разгледай курсовете</LinkButton>}>
          Добавете курс от каталога, за да продължите към плащане.
        </EmptyState>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-soft)]">
            {priced.lines.map((l) => (
              <li key={l.key} className="flex gap-4 p-4 sm:p-5">
                {mediaUrl(l.imageKey) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(l.imageKey)!} alt="" className="hidden aspect-[16/9] w-36 shrink-0 rounded-lg border border-line object-cover sm:block" />
                ) : null}
                <div className="min-w-0 flex-1">
                  {l.isDemo && <DemoBadge className="mb-1" />}
                  <Link href={l.kind === "course" ? `/courses/${l.slug}` : `/courses?bundle=${l.slug}`} className="block font-semibold text-ink hover:text-brand-hover">{l.title}</Link>
                  <p className="mt-1 text-sm text-muted">{l.kind === "bundle" ? "Пакет от курсове" : "Онлайн курс"}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                  <span className="text-lg font-extrabold text-ink tabular">{formatMoney(l.priceCents)}</span>
                  <form action={removeFromCartAction}>
                    <input type="hidden" name="itemId" value={l.itemId} />
                    <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-danger" aria-label={`Премахни „${l.title}“`}>
                      <Trash2 className="h-4 w-4" aria-hidden /> Премахни
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
          <Card className="h-fit space-y-6 border-t-4 border-t-brand p-6">
            <OrderSummary {...priced} couponCode={priced.coupon?.code} />
            {priced.couponError && priced.couponCode && <Alert tone="warning">Промокод {priced.couponCode}: {priced.couponError}</Alert>}
            <CouponForm current={priced.couponCode} />
            <LinkButton href="/checkout" size="lg" className="w-full">Към плащане</LinkButton>
            {!user && <p className="text-center text-sm text-muted">Ще бъдете помолени да влезете или да създадете профил. Количката се запазва.</p>}
          </Card>
        </div>
      )}
    </Container>
  );
}
