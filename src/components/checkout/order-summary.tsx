import { formatMoney } from "@/lib/format";

export function OrderSummary({ lines, subtotalCents, discountCents, totalCents, couponCode }: { lines: { key: string; title: string; priceCents: number; basePriceCents: number; onSale: boolean }[]; subtotalCents: number; discountCents: number; totalCents: number; couponCode?: string | null }) {
  return (
    <div className="tabular">
      <ul className="space-y-3">
        {lines.map((l) => (
          <li key={l.key} className="flex justify-between gap-4 text-[15px]">
            <span className="text-ink">{l.title}</span>
            <span className="shrink-0 text-right">
              {l.onSale && <span className="mr-2 text-sm text-muted line-through">{formatMoney(l.basePriceCents)}</span>}
              {l.priceCents === 0 ? "Безплатно" : formatMoney(l.priceCents)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 border-t border-line-strong pt-4 text-[15px]">
        <div className="flex justify-between"><dt className="text-muted">Междинна сума</dt><dd>{formatMoney(subtotalCents)}</dd></div>
        {discountCents > 0 && (
          <div className="flex justify-between text-success"><dt>Отстъпка{couponCode ? ` (${couponCode})` : ""}</dt><dd>−{formatMoney(discountCents)}</dd></div>
        )}
        <div className="!mt-4 flex items-baseline justify-between gap-4 rounded-[var(--radius-control)] border border-brand/30 bg-tint px-4 py-3.5">
          <dt className="text-base font-bold text-navy">Общо за плащане</dt>
          <dd className="font-display text-[1.875rem] font-extrabold leading-none text-navy">{formatMoney(totalCents)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted">Цените са в евро.</p>
    </div>
  );
}
