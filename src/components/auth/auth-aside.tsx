import { CheckCircle2, ShoppingCart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current";
import { priceCart } from "@/services/orders";
import { formatMoney } from "@/lib/format";

/** Показва запазената оферта/количка при вход и регистрация — потребителят не губи избора си. */
export async function AuthAside({ returnTo }: { returnTo: string }) {
  const user = await getCurrentUser();
  const priced = returnTo.startsWith("/checkout") ? await priceCart(user?.id ?? null) : null;
  if (priced && priced.lines.length > 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line-strong bg-white p-6 shadow-[var(--shadow-card)]">
        <p className="flex items-center gap-2 font-semibold text-brand-deep"><ShoppingCart className="h-5 w-5" aria-hidden /> Изборът Ви е запазен</p>
        <ul className="mt-4 space-y-3">
          {priced.lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-4 text-[15px]">
              <span className="text-ink">{l.title}</span>
              <span className="shrink-0 font-semibold tabular">{formatMoney(l.priceCents)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-tint-strong pt-4 text-sm text-body">След вход или регистрация продължавате директно към плащането.</p>
      </div>
    );
  }
  return (
    <div className="on-dark rounded-[var(--radius-card)] bg-navy p-8 text-blue-100 shadow-[var(--shadow-card)]">
      <p className="font-display text-lg font-bold text-white">С профил в академията</p>
      <ul className="mt-5 space-y-3.5 text-[15px]">
        {["Продължавате уроците от мястото, където сте спрели", "Виждате прогреса си на всяко устройство", "Получавате сертификати за завършените курсове", "Запазвате любими курсове"].map((t) => (
          <li key={t} className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9cc2ff]" aria-hidden />{t}</li>
        ))}
      </ul>
    </div>
  );
}
